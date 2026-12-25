// main:   resp_1 ──▶ resp_2 ──▶ resp_3
//                        ╲
// critic:                 resp_4 ──▶ resp_5

// 例子：准备部署计划

// 第一步：先同时发起两个独立对话：

// 1. planner：为无状态 API 服务起草部署计划。
// 2. research：列出这类服务常见的部署风险。

//第二步： 两条对话互不依赖，可以同时运行。等结果回来后，再从 planner 的计划分出两条路线：
// critic 通过 previous_response_id 接收 planner 的上下文，所以它是在原计划基础上审查
// ；main 也从同一个计划继续，但沿自己的路线修改。最后程序可以比较两边的输出，选择或整合方案。


// main：在原计划中补上回滚和监控步骤。
// critic：审查原计划，找出遗漏和风险。

// 实际使用场景
// - 代码评审：一条分支检查安全问题，另一条检查性能问题。
// - 文档编辑：一条分支改得更简洁，另一条分支改得更正式。
// - 客服处理：一条分支拟定回复，另一条分支检查政策依据和语气。
// - 方案比较：从同一份需求分叉出低成本方案和高可靠性方案。
// - 复杂研究：几个独立对话分别查不同主题，最后汇总。
// 只有在任务之间确实独立、或需要并行比较时，这样做才有价值。它不会自动让单个模型响应更快，也不会自动合并结果；你的程序需要分别收集各条对话的响应，再决定如何比较或整合。


// 代码如下：
// // 在同一套接字上运行两个独立对话。
// 在同一套接字上运行两个独立对话。
import OpenAI from "openai";
import type { ResponsesStreamMessage } from "openai/resources/responses/internal-base.mjs";
import { ResponsesWS } from "openai/resources/responses/ws";

const client = new OpenAI();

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


const connection = new ResponsesWS(client);
sendCreate(connection, "planner", "起草一份部署计划。")
sendCreate(connection, "research", "列出部署风险。")

// 从 planner 的响应派生分支，然后让原分支与新分支并行运行。
sendCreate(
    connection,
    "critic",
    "找出这份计划中的疏漏。",
    previous_response_id=planner_response_id,
)
waitForInProgress(connection, "critic")

sendCreate(
    connection,
    "planner",
    "补充回滚步骤。",
    previous_response_id=planner_response_id,
)