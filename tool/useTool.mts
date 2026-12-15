// Responses API 提供统一的接口，帮助您构建具备智能体能力的应用。它支持以下功能：

// 内置工具，包括网页搜索、文件搜索、计算机使用、代码解释器和远程 MCP 服务器。
// 连贯的多轮交互。您可以传入先前的响应，提高推理结果的准确性。
// 原生支持文本和图像两种模态。
// 默认支持智能体循环：在一次 API 请求中，模型可以调用多个工具，例如 web_search、image_generation、file_search、code_interpreter(代码解释器)、远程 MCP 服务器，以及您自定义的函数。

import OpenAI from "openai";
const client = new OpenAI();
const model = "gpt-6-luna";

const answer = await client.responses.create({
  model,
  input: "Who is the current president of France?",
  tools: [{ type: "web_search" }],
});

console.log(answer.output_text);