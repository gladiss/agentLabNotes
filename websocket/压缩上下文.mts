// WebSocket 模式下可以启用服务端自动压缩上下文：在 response.create 里设置 context_management 和 compact_threshold。
// 当对话上下文达到阈值附近时，API 会在生成过程中压缩历史；后续仍用最新的 previous_response_id 接续对话，
// 不需要另外调用 HTTP /responses/compact。(Compaction 文档 · WebSocket 模式文档)

// 压缩上下文参数
// context_management
// const compaction = [
//   {
//     type: "compaction" as const,
//     compact_threshold: 100_000,
//   },
// ];





import OpenAI from "openai";
import { ResponsesWS } from "openai/resources/responses/ws";

const client = new OpenAI();
const ws = new ResponsesWS(client);

const model = "gpt-6.3-astra";

const compaction = [
  {
    type: "compaction" as const,
    compact_threshold: 100_000,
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


// 第一轮
ws.send({
  type: "response.create",
  stream_id: "main",
  model,
  store: false,
  context_management: compaction,
  input: "我们开始排查一个测试失败问题。请先制定排查计划。",
});

const first = await waitForResponse(ws);

// 第二轮：继续同一条 WebSocket 对话
ws.send({
  type: "response.create",
  stream_id: "main",
  model,
  store: false,
  context_management: compaction,
  previous_response_id: first.id,
  input: "测试仍然失败。请继续分析，并给出下一步检查建议。",
});

const second = await waitForResponse(ws);
console.log(second.output_text);