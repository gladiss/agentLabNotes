**后台请求（background: true）**让 Responses API 在后台异步处理较长的任务。发起请求后，程序会很快拿到初始状态和 response.id，无需一直等待模型生成完；之后可以查询状态，或等 webhook 通知完成。

使用场景：后台生成长报告
用户提交一份很长的材料，要求生成分析报告。你的服务器启动后台请求并保存 id，先回复用户“报告正在生成”；模型完成后，OpenAI 向你的 webhook 发出通知，服务器取回报告并保存或通知用户。
通过 webhook 接收结果

为发送后台请求的项目创建 webhook 端点。订阅 response.completed，并按需订阅与失败、未完成或已取消的响应对应的事件。
对收到的事件验证签名。将耗时较长的工作交给后台工作进程，接受事件后立即返回 2xx 响应。
对于 response.completed 事件，使用 event.data.id 获取响应。其他终态事件按应用的工作流处理。


Webhook 需要一个公网可访问的 HTTPS 地址。本机开发时，可以用隧道工具把公网地址转发到本机的 8000 端口。


方式一：请通过 webhook 获取请求完成通知

import OpenAI from "openai";
import express from "express";

const apiKey = process.env.OPENAI_API_KEY;
const webhookSecret = process.env.OPENAI_WEBHOOK_SECRET;

if (!apiKey || !webhookSecret) {
  throw new Error("请设置 OPENAI_API_KEY 和 OPENAI_WEBHOOK_SECRET");
}

const client = new OpenAI({
  apiKey,
  webhookSecret,
});

const app = express();

// 签名校验需要未经 JSON 解析的原始请求体。
// 不要在这之前使用 express.json()。



app.use(express.text({ type: "application/json" }));

app.post("/webhook", async (req, res) => {
  let event;

  try {
    // 校验 Webhook 签名，再解析事件内容
    event = await client.webhooks.unwrap(req.body, req.headers);
  } catch (error) {
    console.error("Webhook 签名校验失败：", error);
    res.status(400).send("Invalid webhook signature");
    return;
  }

  try {
    if (event.type === "response.completed") {
      const responseId = event.data.id;

      // 完成事件里提供 response ID；用它取回完整响应
      const response = await client.responses.retrieve(responseId);

      console.log("后台响应完成：", responseId);
      console.log("生成结果：", response.output_text);
    } else if (
      event.type === "response.failed" ||
      event.type === "response.incomplete"
    ) {
      console.error("后台响应未成功完成：", event.type, event.data);
    } else {
      // 其他事件按需处理
      console.log("收到 Webhook 事件：", event.type);
    }

    // 告诉 OpenAI 已收到事件
    res.sendStatus(200);
  } catch (error) {
    console.error("处理 Webhook 事件失败：", error);
    res.sendStatus(500);
  }
});

app.post("/start", async (_req, res) => {
  try {
    const response = await client.responses.create({
      model: "gpt-6-luna",
      input: "写一篇关于水獭探索太空的短篇故事。",
      background: true,
    });

    // 实际应用中应把 ID 保存到数据库，方便关联用户任务
    console.log("后台任务已创建：", response.id, response.status);

    res.json({
      responseId: response.id,
      status: response.status,
    });
  } catch (error) {
    console.error("创建后台任务失败：", error);
    res.status(500).json({ error: "创建后台任务失败" });
  }
});

app.listen(8000, () => {
  console.log("服务器运行在 http://localhost:8000");
});

- /start 接口由你的应用调用，用来告诉服务器“请开始这个任务”。服务器再向 OpenAI 发起后台请求，并把任务 ID 返回。
- Webhook由 OpenAI 调用，用来告诉你的服务器“这个任务已经完成、失败或未完成”。
后台任务可能要运行一段时间。如果让 /start 一直等到模型完成，浏览器连接可能超时，服务器连接也会一直被占用。采用这种方式，/start 很快返回任务 ID；任务完成后 OpenAI 再通过 Webhook 通知你的服务器。你的服务器收到通知后可以保存结果、更新任务状态，或让用户之后查看。

可以把它想成取号办事：/start 是取号，OpenAI 在后台处理；Webhook 是办完后通知你的服务器。

Webhook 是后端很常见的事件通知模式。支付成功通知、电商物流更新、代码托管平台的仓库事件，也常用类似方式。不过它只适合你的服务有可被外部访问的 HTTP 地址，并且需要及时接收通知的场景。



方式二：用 response.id 轮询

这里每隔 2 秒用 client.responses.retrieve(response.id) 查询一次；任务完成后读取 output_text。短任务用轮询容易上手；需要处理很多长任务时，Webhook 通常更合适，因为它会在状态变化时通知你的服务器。

如果暂时没有公网 Webhook 地址，可以保存 ID 并定时查询。把下面代码作为单独的脚本运行：
当 status 为 queued 或 in_progress 时，请继续轮询。确认状态为 completed 后，才能将输出视为最终结果


import OpenAI from "openai";

const client = new OpenAI();

let response = await client.responses.create({
  model: "gpt-6-luna",
  input: "写一篇关于水獭探索太空的短篇故事。",
  background: true,
});

console.log("任务 ID：", response.id);
console.log("当前状态：", response.status);

while (response.status === "queued" || response.status === "in_progress") {
  await new Promise((resolve) => setTimeout(resolve, 2000));

  response = await client.responses.retrieve(response.id);
  console.log("当前状态：", response.status);
}

if (response.status === "completed") {
  console.log("生成结果：", response.output_text);
} else {
  console.log("任务没有正常完成：", response.status);
}




 比较久的后台任务，可以设置等待时间，有折扣

可以把 background: true 理解为“提交任务后先返回任务编号，模型继续在后台处理”。background_options.completion_window 则选择请求的完成时间窗口：
- soonest：尽快完成，适合用户正在等待结果的任务。
- 2h：允许在 2 小时窗口内完成。
- 8h：允许在 8 小时窗口内完成，适合可以等到稍后处理的工作，例如夜间审查文档。
2h 和 8h 请求必须使用标准服务层级（通常把 service_tier 设为 "default"），并且不启用流式输出。文档说这两种窗口可以享受相应折扣，但请求会使用专门的后台速率限制；折扣不是“马上完成”，而是你接受更长的完成时间。


const response = await client.responses.create({
  model: "gpt-6.1-terra",
  input: "请审查这批文档，并列出缺少审批的文件。",
  background: true,
  background_options: {
    completion_window: "8h",
  },
  service_tier: "default",
  stream: false,
});

console.log(response.id);     // 保存 ID，之后用 webhook 或轮询取结果
console.log(response.status); // 初始状态可能是 queued 或 in_progress

对于 soonest，可以省略 background_options.completion_window。如果请求的后续步骤还要继续使用同一条长任务流程，文档还提到可以用 background_options.continuation_id 标记这条流程；只有一次请求时通常不需要设置。

简单来说：任务着急、用户在等结果，就用 soonest；任务可以延后处理，就考虑 2h 或 8h。 这些折扣窗口和模型可用范围会变化，实际使用前应查看当前的



取消后台响应

import OpenAI from "openai";
const client = new OpenAI();

const resp = await client.responses.cancel("resp_123");

console.log(resp.status);


| 功能 | 主要解决什么问题 | 好理解的说法 |
|---|---|---|
| `background: true` | 请求运行时间长，HTTP 请求不想一直等着 | **任务放后台跑，我稍后查结果** |
| 持续推理 `reasoning.experimental.persistent.deadline` | 复杂任务需要多次尝试、检查和修正 | **让模型在任务上持续推进，最多有 24 小时期限** |


只用后台模式
适合任务可能较慢，但通常一轮就能完成：

只用持续推理的概念
适合模型要反复验证，例如排赛程、发现冲突后修改，再重新检查。它设置的是任务期限和持续推进方式；不是轮询功能，也不是通知机制。

两个一起用
长时间、反复验证的任务，常会同时设置：

const response = await client.responses.create({
  model: "gpt-6.3-astra",
  background: true,
  input: "安排赛程，检查约束；若发现冲突就修改并再次检查。",
  tools: [{ type: "clock" }],
  reasoning: {
    experimental: {
      persistent: { deadline: "24h" },
    },
  },
});