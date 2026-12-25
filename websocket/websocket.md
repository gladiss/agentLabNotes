WebSocket 模式


使用同一条 WebSocket 持久连接并行运行对话、从响应链派生分支并发送增量输入，降低智能体工作流的延迟。


Responses API 支持 WebSocket 模式，适用于长时间运行且频繁调用工具的工作流。除了降低延迟，您还可以通过 stream_id 实现 WebSocket 多路复用：在一条连接到 /v1/responses 的持久连接上并行运行多个对话，并从现有对话派生分支，在新流上继续运行。接续每一轮对话时，只需发送新增的输入项和 previous_response_id。


WebSocket 本身会通过事件逐步传送响应，所以这个模式里不用另外设置 stream: true。
WebSocket 的优势主要在多个连续回合：比如模型调用工具、你的程序执行工具、再把结果交回模型，全部复用同一连接。

为什么使用 WebSocket 模式

当工作流需要模型与工具之间进行多次往返交互时，WebSocket 模式尤其适用，例如智能体编程或反复调用工具的编排循环。

实际项目中什么时候用 WebSocket？WebSocket 更偏向 Agent、编程助手、复杂工具编排等需要连续多轮交互的场景

WebSocket 模式比较适合同一个连接上有很多次连续模型交互的流程，例如：
- 编程 Agent 反复请求模型、运行测试或查询文件，再把工具结果交回模型。
- 多步骤研究 Agent 连续检索资料、分析结果、继续调用工具。
- 希望一个连接并行处理多个对话通道，并通过 stream_id 区分。
- 应用需要持续接收生成进度，并尽量减少多次请求建立连接的开销。
官方特别提到，WebSocket 适合长时间、多工具往返的工作流；stream_id 可以在一个持久连接上承载多个通道。

由于连接保持打开，且每轮只发送增量输入，WebSocket 模式可以减少接续每一轮的开销，降低长调用链的端到端延迟。在包含至少 20 次工具调用的运行中，我们观察到端到端执行速度最多可提升约 40%


在 WebSocket 模式下，客户端通过发送 response.create 事件开始每一轮对话。事件载荷与常规的创建响应请求体一致，但不使用 stream 和 background 等特定于传输方式的字段。


通过 Responses API 的 WebSocket 模式发送一次请求，接收模型逐步生成的文本，并在响应完成后关闭连接。

例子：


```
import OpenAI from "openai";
import { ResponsesWS } from "openai/resources/responses/ws";

//创建 API 客户端，并建立后端与 OpenAI 之间的 WebSocket 连接。
const client = new OpenAI();
const ws = new ResponsesWS(client);

发送一个创建响应的请求：
- type: "response.create"：告诉服务端开始生成响应。
- stream_id: "main"：把请求放在名为 main 的通道里，便于在一个连接上区分不同会话。
- model：指定模型。
- store: false：不把 Response 保存成之后可检索的对象；在 WebSocket 连接中仍可继续当前响应链。
- input：用户消息，内容是“查找 fizz_buzz()”。
- tools: []：没有提供工具，所以模型不能真的访问文件系统或搜索代码仓库。它只能根据你在输入里提供的信息回答；这段代码本身没有把项目文件发给模型。

try {
  ws.send({
    type: "response.create",
    stream_id: "main",
    model: "gpt-6.3-astra",
    store: false,
    input: [
      {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text: "Find fizz_buzz()" }],
      },
    ],
    tools: [],
  });
  let completed = false;

  //持续读取 WebSocket 发回的事件，直到循环退出。
  for await (const event of ws) {
    if (event.type === "error") throw event.error;
    if (event.type !== "message") continue;
    // 遇到连接错误就抛出；忽略非消息事件。
    const message = event.message;
    if (message.type === "response.output_text.delta") {
        //每收到一小段新文本，就立即写到终端，不必等整篇回答完成。这就是流式输出。
      process.stdout.write(message.delta);
    } else if (message.type === "response.completed") {
       //  收到完成事件后，标记任务完成并退出循环。
      completed = true;
      break;
    } else if (
      message.type === "response.failed" ||
      message.type === "response.incomplete"
    ) {
        // 如果响应失败或未完成，就报错。
        // 最后，如果连接提前结束但没收到完成事件，会抛错；finally 则确保关闭 WebSocket。
      throw new Error(JSON.stringify(message));
    }
  }
  if (!completed)
    throw new Error("Connection closed before the response finished.");
} finally {
  ws.close();
}

```


| 功能 | 主要解决的问题 | 常见方式 |
|---|---|---|
| WebSocket | 保持双向连接，便于连续发送输入、接收事件和多轮接续 | 适合长工具链、多轮 Agent |
| `stream: true` | 逐段收到生成内容，不必等完整回答 | Responses API 通过 HTTP SSE 流式输出 |
| `background: true` | 请求较久时先返回任务 ID，让服务端在后台继续运行 | 之后用 Webhook 通知，或用 ID 轮询 |




- 只想边生成边显示：用 HTTP stream: true。
- 需要在同一连接上反复进行模型与工具交互：考虑 WebSocket。
- 任务耗时长，用户可以先离开，稍后再取结果：用 background: true 配合 Webhook 或轮询。

如果 Agent 需要连续进行很多轮“模型请求 → 调用工具 → 把结果交回模型”，WebSocket 的主要优势是复用同一条连接，减少每轮重新建立 HTTP 请求的开销。官方特别指出，它适用于长工具调用工作流；在某些 20 次以上工具调用的流程中，端到端耗时可能明显降低



并行运行对话

您可以使用 stream_id 参数，在同一连接上同时维持多个对话。连续发送多个独立的 response.create 事件，并为它们指定不同的 stream_id 值。服务器可以在同一连接上并发处理这些请求。不同请求的事件可能交错到达，因此请使用一个读取循环，并根据 stream_id 分发每个事件。

stream_id 用于标识一条 WebSocket 连接上的一个有序通道。请区分 stream_id 和 previous_response_id 的作用：

stream_id 决定事件发往哪个通道，以及哪些请求按先进先出的顺序运行。
previous_response_id 决定当前对话从哪条响应接续。



<!-- | 字段 | 作用 |
|---|---|
| `stream_id` | 标记事件属于哪个通道，并控制同一通道内请求的顺序 |
| `previous_response_id` | 指定从哪个响应接续上下文，也可以据此派生分支 |
| `latestResponseIdByLane` | 应用自己保存的“每个通道最新响应 ID” | -->


```
import OpenAI from "openai";
import type { ResponsesStreamMessage } from "openai/resources/responses/internal-base.mjs";
import { ResponsesWS } from "openai/resources/responses/ws";

const client = new OpenAI();

// 	应用自己保存的“每个通道最新响应 ID”
const latestResponseIdByLane = new Map();

function sendCreate(
  ws: ResponsesWS,
  streamId: string,
  text: string,
  previousResponseId = latestResponseIdByLane.get(streamId)
) {
  ws.send({
    type: "response.create",
    stream_id: streamId,
    model: "gpt-6.3-astra",
    store: false,
    input: [
      {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text }],
      },
    ],
    previous_response_id: previousResponseId,
  });
}

async function readMessage(
  events: AsyncIterableIterator<ResponsesStreamMessage>
) {
  while (true) {
    const { value: event, done } = await events.next();
    if (done)
      throw new Error("Connection closed before all responses finished.");
    if (event.type === "error") throw event.error;
    if (event.type !== "message") continue;
    const message = event.message;
    if (
      message.type === "response.failed" ||
      message.type === "response.incomplete"
    ) {
      throw new Error(
        `Lane ${message.stream_id} failed: ${JSON.stringify(message)}`
      );
    }
    return message;
  }
}

async function drainUntilComplete(
  events: AsyncIterableIterator<ResponsesStreamMessage>,
  expectedStreamIds: Iterable<unknown> | null | undefined
) {
  const remaining = new Set(expectedStreamIds);
  while (remaining.size > 0) {
    const message = await readMessage(events);
    const streamId = message.stream_id;
    if (!streamId || !remaining.has(streamId)) continue;
    if (message.type === "response.completed") {
      latestResponseIdByLane.set(streamId, message.response.id);
      remaining.delete(streamId);
    }
  }
}

async function waitForInProgress(
  events: AsyncIterableIterator<ResponsesStreamMessage>,
  streamId: string
) {
  while (true) {
    const message = await readMessage(events);
    if (
      message.type === "response.in_progress" &&
      message.stream_id === streamId
    )
      return;
  }
}

const ws = new ResponsesWS(client);
// Keep one iterator so events stay queued while moving between phases.
const events = ws.stream();
try {
  // Run two independent conversations in parallel.
  sendCreate(
    ws,
    "planner",
    "Draft a deployment plan for a stateless API service."
  );
  sendCreate(
    ws,
    "research",
    "List common deployment risks for a stateless API service."
  );
  await drainUntilComplete(events, new Set(["planner", "research"]));

  // Fork the planner conversation and continue its original branch in parallel.
  const plannerResponseId = latestResponseIdByLane.get("planner");
  sendCreate(
    ws,
    "critic",
    "Find gaps in this deployment plan.",
    plannerResponseId
  );
  // Let the fork load its parent before advancing the original lane's cache.
  await waitForInProgress(events, "critic");
  sendCreate(
    ws,
    "planner",
    "Add rollback and monitoring steps to the plan.",
    plannerResponseId
  );
  await drainUntilComplete(events, new Set(["critic", "planner"]));
} finally {
  await events.return?.();
  ws.close();
}
```

store 控制响应是否作为可检索的响应记录持久保存，简单记：true 偏向持久检索；false 偏向连接内临时续聊

| 设置 | 含义 | 适合场景 |
|---|---|---|
| `store: true` | 保存响应，之后可用响应 ID 检索，通常也方便在后续请求中引用它 | 希望跨连接继续对话、稍后查看或恢复响应 |
| `store: false` | 不持久保存响应记录；当前 WebSocket 连接中仍可继续使用响应 ID 接续上下文，但依赖连接内缓存 | 临时对话，或不希望保存响应记录 |


store: false 时，在当前 WebSocket 连接里仍可用 previous_response_id 接续对话，也可以用它从已有响应分叉。

区别在于：这类响应不作为可长期检索的记录保存，续接依赖当前连接保留的上下文缓存。连接断开后，不能保证还能用这个 ID 恢复对话。