// **连续多轮对话时，下一次请求要怎样让模型知道前面聊过什么。**Responses API 不会自动记住所有独立请求；你需要选择一种方式管理上下文。s


// 方式一：previous_response_id 连接上一轮

// 把上一轮的响应 ID 传给下一次请求。OpenAI 会沿着这条响应链提供上下文，适合普通聊天或连续问答。

import OpenAI from "openai";

const client = new OpenAI();

const res1 = await client.responses.create({
  model: "gpt-6.3-astra",
  input: "What is the capital of France?",
  store: true,
});

const res2 = await client.responses.create({
  model: "gpt-6.3-astra",
  input: "And its population?",
  previous_response_id: res1.id,
  store: true,  // 默认开启存储，并且store 的值不能是false，否则会报错。因为多轮对话需要存储上下文。
});

//Responses 默认将响应保留至少 30 天， 

// 方式二使用 Responses 时，您可以手动将一个响应的输出作为下一次请求的输入。toResponseInputItems

// 所以你这段使用 toResponseInputItems 的代码中，两种值都能配合本地 context 管理历史：
// - 用 false：更明确地表示不保存 Response 状态；继续对话时传回完整历史条目。
// - 用 true：同时保存 Response 对象，但你仍然可以选择手动传 context。

import { toResponseInputItems } from "openai/lib/responses/ResponseInputItems";

let context: OpenAI.Responses.ResponseInput = [
  { role: "user", content: "What is the capital of France?" },
];

const output1 = await client.responses.create({
  model: "gpt-6.3-astra",
  input: context,
});

// Append the first response’s output to context
context = context.concat(toResponseInputItems(output1.output));

// Add the next user message
context.push({ role: "user", content: "And its population?" });

const output2 = await client.responses.create({
  model: "gpt-6.3-astra",
  input: context,
});

console.log(output2.output_text);
