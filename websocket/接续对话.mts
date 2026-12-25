// 使用同一条 WebSocket 持久连接并行运行对话、从响应链派生分支并发送增量输入，降低智能体工作流的延迟。

// 使用增量输入接续对话

// 要在响应仍在生成时添加用户指令，请使用轮次内引导。
// 这样可以保留已完成的工作，并在接续时纳入新指令。
// 要在两轮之间接续对话或提交工具结果，请按以下方式发送 response.create 事件。

// 要继续运行，请再发送一个 response.create 事件，并按如下方式设置字段：

// 将 previous_response_id 设为上一条响应的 ID。
// 在 input 中仅包含新增项，例如工具输出和下一条用户消息。

// 复用 stream_id 时，如果未指定 previous_response_id，就会开始一个新响应，不会接续原来的对话。

import OpenAI from "openai";
import { ResponsesWS } from "openai/resources/responses/ws";

const client = new OpenAI();
const model = "gpt-6.3-astra";

const tools: OpenAI.Responses.Tool[] = [
  {
    type: "function",
    name: "get_test_results",
    description: "Return a local demo test result.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    strict: true,
  },
];

async function waitForResponse(ws: ResponsesWS) {
  for await (const event of ws) {
    if (event.type === "error") throw event.error;
    if (event.type !== "message") continue;
    const message = event.message;
    if (message.type === "response.output_text.delta") {
      process.stdout.write(message.delta);
    } else if (message.type === "response.completed") {
      return message.response;
    } else if (
      message.type === "response.failed" ||
      message.type === "response.incomplete"
    ) {
      throw new Error(JSON.stringify(message));
    }
  }
  throw new Error("Connection closed before the response finished.");
}

const ws = new ResponsesWS(client);
try {
  ws.send({
    type: "response.create",
    stream_id: "main",
    model,
    store: false,
    input: "Find the failing test and suggest a fix.",
    tools,
    tool_choice: { type: "function", name: "get_test_results" },
    parallel_tool_calls: false,
  });
  const first = await waitForResponse(ws);
  const call = first.output.find((item) => item.type === "function_call");
  if (!call || call.name !== "get_test_results") {
    throw new Error("Expected a get_test_results function call.");
  }
  const result = {
    test: "test_fizz_buzz",
    failure: 'Expected "FizzBuzz" for 15, got "Fizz".',
  };

  // Continue on the same socket with the actual response and tool-call IDs.
  ws.send({
    type: "response.create",
    stream_id: "main",
    model,
    store: false,
    previous_response_id: first.id,
    input: [
      {
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(result),
      },
      { role: "user", content: "Now optimize it." },
    ],
    tools,
    tool_choice: "none",
  });
  await waitForResponse(ws);
} finally {
  ws.close();
}


// 创建 WebSocket
//     ↓
// 发送第一轮请求，要求模型调用 get_test_results
//     ↓
// 接收模型的工具调用
//     ↓
// 程序生成一份模拟测试结果
//     ↓
// 在同一个 WebSocket 上发送第二轮请求
//     ↓
// 把工具结果和新要求交给模型
//     ↓
// 接收并打印模型的回答
//     ↓
// 关闭 WebSocket


// 接续机制

// WebSocket 模式与 HTTP 模式使用相同的 previous_response_id 
// 规则来串联响应，同时支持在当前打开的套接字上以更低的延迟接续对话。

// 2. toResponseInputItems