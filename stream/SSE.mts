	// Responses API 通过 HTTP SSE 流式输出

import OpenAI from "openai";

const client = new OpenAI();

const stream = await client.responses.create({
  model: "gpt-6.3-astra",
  input: "写一段故事。",
  stream: true,
});

for await (const event of stream) {
  // 接收 SSE 事件
}