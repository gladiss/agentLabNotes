Responses 的优势

与 Chat Completions 相比，Responses API 有以下优势：

1. 模型表现更好：GPT-5 等推理模型在 Responses 中的表现优于在 Chat Completions 中的表现。在内部评估中，使用相同的提示词和设置时，SWE-bench 成绩提高了 3%。
2. 默认支持智能体循环：在一次 API 请求中，模型可以调用多个工具，例如 web_search、image_generation、file_search、code_interpreter、远程 MCP 服务器，以及您自定义的函数。
3. 成本更低：更高的缓存利用率降低了成本。在内部测试中，缓存利用率比 Chat Completions 提高了 40% 至 80%。
4. 跨轮次保留上下文：使用 store: true 可以在轮次之间保留状态，包括推理和工具调用的上下文。
5.输入灵活：可以通过 input 传入字符串或消息列表。在 developer 消息中指定持续生效的规则，通过顶层 instructions 指定仅适用于本次响应的指令。
6. 加密推理：无需存储状态即可使用高级推理功能。
7. 支持未来的模型：Responses 的设计考虑了对即将推出的模型的支持。
8. 支持的功能有：文本生成、视觉、音频（仅支持输入）、结构化输出、推理摘要、工具：（函数调用、网页搜索、图片生成和编辑、文件搜索、代码解释器、MCP、计算机使用



response 对象常用属性
client.responses.create(...) 返回的是一个 Response 对象。常用属性包括：

| 属性 | 用途 |
|---|---|
| `id` | 这次响应的 ID |
| `status` | 响应状态，例如完成或处理中 |
| `output` | 模型返回的完整输出条目数组，可能包含文本、工具调用等 |
| `output_text` | SDK 提供的便捷属性，汇总输出文本 |
| `error` | 响应错误信息（如果有） |
| `usage` | 输入和输出 token 使用统计 |
| `model` | 实际使用的模型 |


如果只需要最终文本，请使用 SDK 的 output_text 辅助属性。如果流程涉及推理、工具或多模态输出，请遍历 response.output，根据每个条目的 type 分别处理。


response API
| 概念 | Responses API 中对应形式 |
|---|---|
| 输入消息 | `input` |
| 持续生效的指令 | 将持续生效的规则写入第一条 developer 消息，并将该消息放在 input 中。仅适用于单轮的指令通过顶层 instructions 指定 |
| 用户消息 | `input` 中 `role: "user"` 的条目 |
| 模型输出 | `response.output` |
| 便捷取出文本 | `response.output_text` |
| 工具调用 | `function_call` 输出条目 |
| 工具执行结果 | `function_call_output` 输入条目 |
| 结构化输出 | `text.format`，可配置 JSON Schema |
| 多个候选结果 | 没有 `n` 参数；需要分别发送请求 |

注意：developer 消息放在 input 数组中；顶层 instructions 则单独传入。两种方式都可以传递规则。通常，instructions 适合当前这次请求；developer 消息适合你想把规则作为对话输入的一部分来组织或传递的情况。

```
import OpenAI from "openai";

const client = new OpenAI();

// 写法一：把规则放在 input 的 developer 消息里
const responseWithDeveloper = await client.responses.create({
  model: "gpt-6-luna",
  input: [
    {
      role: "developer",
      content: "你是一个信息提取助手。只根据用户提供的内容回答，不要猜测。",
    },
    {
      role: "user",
      content: "Jane, 54 years old",
    },
  ],
});

console.log(responseWithDeveloper.output_text);
```

第二种写法使用顶层 instructions：
```
const responseWithInstructions = await client.responses.create({
  model: "gpt-6-luna",
  instructions: "你是一个信息提取助手。只根据用户提供的内容回答，不要猜测。",
  input: "Jane, 54 years old",
});

console.log(responseWithInstructions.output_text);
```

结合使用

```
const response = await client.responses.create({
  model: "gpt-6-luna",

  // 当前请求的整体要求
  instructions: "请用中文回答，并保持简洁。",

  input: [
    {
      role: "developer",
      content: "你是信息提取助手。只提取输入中明确出现的姓名和年龄；没有的信息不要猜。",
    },
    {
      role: "user",
      content: "Jane, 54 years old",
    },
  ],
});

console.log(response.output_text);
```




| 属性        | 常见值                                             | 说明                                                                   |
| --------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| `role`    | `"developer"`、`"system"`、`"user"`、`"assistant"` | 消息角色。`developer` / `system` 用来提供指令，`user` 表示用户输入，`assistant` 表示助手消息。 |
| `content` | 字符串，或内容对象数组                                     | 消息内容，可以是文本，也可以是图片、音频等多模态内容。                                          |

和

| `type`          | 用途   |
| --------------- | ---- |
| `"input_text"`  | 输入文本 |
| `"input_image"` | 输入图片 |
| `"input_audio"` | 输入音频 |
| `"input_file"`  | 输入文件 |

 帮我整理成一个表