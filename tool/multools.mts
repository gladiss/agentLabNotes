import OpenAI from "openai";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const client = new OpenAI();
const model = "gpt-6-luna";

// 工具定义：查询天气
const tools: OpenAI.Responses.Tool[] = [
  {
    type: "function",
    name: "get_weather",
    description: "Retrieves current weather for the given location.",
    parameters: {
      type: "object",
      properties: {
        location: {
          type: "string",
          description: "City and country, e.g. Bogotá, Colombia",
        },
        units: {
          type: "string",
          enum: ["celsius", "fahrenheit"],
          description: "Units the temperature will be returned in.",
        },
      },
      required: ["location", "units"],
      additionalProperties: false,
    },
    strict: true,
  },

  // 工具定义：发送邮件
  {
    type: "function",
    name: "send_email",
    description: "Send an email containing the weather report.",
    parameters: {
      type: "object",
      properties: {
        to: {
          type: "string",
          description: "Recipient email address",
        },
        subject: {
          type: "string",
          description: "Email subject",
        },
        body: {
          type: "string",
          description: "Email body",
        },
      },
      required: ["to", "subject", "body"],
      additionalProperties: false,
    },
    strict: true,
  },
];

// 示例实现：请替换成真实天气 API 调用
async function getWeather(
  location: string,
  units: "celsius" | "fahrenheit",
) {
  return {
    location,
    temperature: units === "celsius" ? 18 : 64,
    units,
    conditions: "Partly cloudy",
  };
}

// 示例实现：请替换成真实邮件服务调用，例如 Resend、SendGrid 或 SMTP
async function sendEmail(to: string, subject: string, body: string) {
  console.log("\n准备发送邮件：");
  console.log("收件人：", to);
  console.log("主题：", subject);
  console.log("正文：\n" + body);

  // 在这里调用你的邮件服务。
  // 目前只是演示，不会真的发送邮件。
  return { success: true, message: "Demo only; no email was actually sent." };
}

//这行创建一个 readline 接口，并告诉它从 input 读取键盘内容、把提示文字写到 output。

const rl = createInterface({ input, output });

try {
  const recipient = await rl.question("请输入接收天气报告的邮箱：");

  // 将用户请求和收件邮箱明确交给模型。
  let response = await client.responses.create({
    model,
    instructions:
      "你是天气邮件助手。先调用 get_weather 查询天气，再根据天气结果撰写邮件并调用 send_email。只把天气查询结果写入邮件，不要编造天气数据。",
    input: `请查询巴黎和伦敦的摄氏天气，并将天气报告发送到这个邮箱：${recipient}`,
    tools,
    tool_choice: "auto",
  });

  console.log(response.output, 'response.output');

//   - 第 1 轮：初始响应有两个天气调用 → 执行两个天气工具 → 调用模型一次。
// - 第 2 轮：新响应有邮件调用 → 执行邮件工具 → 再调用模型一次。
// - 第 3 轮：新响应没有工具调用 → 打印最终回答并退出，不再调用模型。

  // 处理模型提出的工具调用。工具可能分多轮调用。
  for (let turn = 0; turn < 5; turn++) {
    // response 是每一次上一轮执行的结果

    console.log(`\n=== 工具调用轮次 ${turn + 1} ===`);
    console.dir(response.output, { depth: null });

    const functionCalls = response.output.filter(
      (item) => item.type === "function_call",
    );

    //进入循环，检查当前响应里有没有工具调用。
    // 2. 没有：打印最终回答，然后 break 退出，不会调用 client.responses.create(...)。
   // 3. 有：程序执行工具，收集 toolOutputs，再调用 client.responses.create(...) 把工具结果交给模型。
    if (functionCalls.length === 0) {
        // 循环的出口，最后一次没有工具调用了，就把结果打印出来
      console.log("\n助手回复：");
      console.log(response.output_text); // 打印最终回答
      break;
    }

    const toolOutputs: OpenAI.Responses.ResponseInputItem[] = [];

    for (const call of functionCalls) {
      const args = JSON.parse(call.arguments) as Record<string, unknown>;

      let result: unknown;

      if (call.name === "get_weather") {
        result = await getWeather(
          String(args.location),
          args.units as "celsius" | "fahrenheit",
        );
      } else if (call.name === "send_email") {
        result = await sendEmail(
          String(args.to),
          String(args.subject),
          String(args.body),
        );
      } else {
        result = { error: `Unknown tool: ${call.name}` };
      }

      console.log(`工具 ${call.name} 执行结果：`, result);

      toolOutputs.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(result),
      });
    }
    console.log(toolOutputs, 'toolOutputs');

    //模型拿到天气结果后，才会决定调用 send_email。所以 send_email 会出现在第二次请求返回的 response.output，而不是第一次的结果里。
    response = await client.responses.create({
      model,
      previous_response_id: response.id, // 多轮对话，继承上一次的对话结果
      input: toolOutputs,
      tools,
      tool_choice: "auto",
    });

    console.log(response.output, 'response.output');
    console.log(response.output_text, 'response.output_text');

    if (turn === 4) {
      console.log("工具调用轮数达到上限，已停止。");
    }
  }
} finally {
  rl.close();
}




// 1. 模型：调用 get_weather（巴黎）+ get_weather（伦敦）
// 2. 程序：执行两次天气查询，返回结果
// 3. 模型：调用 send_email
// 4. 程序：执行邮件发送，返回结果， 开启多轮对话使用了 previous_response_id，把前两次的天气查询结果传给模型，模型生成邮件内容并调用 send_email

