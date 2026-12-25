// OpenAI 上某个后台响应完成
// → OpenAI 向你配置的公开 URL 发送 POST 请求
// → Node/Express 的 /webhook 路由接收请求
// → SDK 验证签名并解析事件
// → 你的代码按事件类型处理

// 这段代码搭了一个 Node.js + Express 服务，用来接收 OpenAI 发来的 Webhook 通知。收到“响应已完成”事件后，它再向 OpenAI 查询完整响应，并打印生成的文本。


import OpenAI from "openai";
import express from "express";

const app = express();
const client = new OpenAI({ webhookSecret: process.env.OPENAI_WEBHOOK_SECRET });

// Don't use express.json() because signature verification needs the raw text body
app.use(express.text({ type: "application/json" }));

app.post("/webhook", async (req, res) => {
  try {
//     unwrap() 是 OpenAI SDK 的方法。它会使用：
// - req.body：收到的原始请求体；
// - req.headers：请求头里的签名信息；
// - 初始化客户端时配置的 webhookSecret；
// 校验签名并解析 JSON，返回可读取的事件对象。签名错误时会抛出异常。
    const event = await client.webhooks.unwrap(req.body, req.headers);

    if (event.type === "response.completed") {
      const response_id = event.data.id;
    //   根据响应 ID 取回响应
      const response = await client.responses.retrieve(response_id);
    //   从输出中提取文本
      const output_text = response.output
        .filter((item) => item.type === "message")
        .flatMap((item) => item.content)
        .filter((contentItem) => contentItem.type === "output_text")
        .map((contentItem) => contentItem.text)
        .join("");

      console.log("Response output:", output_text);
    }
    // 表示你的服务已成功收到并处理这条 Webhook。返回 2xx 很重要；若 OpenAI 没收到成功响应，可能会再次投递事件。
    res.status(200).send();
  } catch (error) {
    if (error instanceof OpenAI.InvalidWebhookSignatureError) {
      console.error("Invalid signature", error);
      res.status(400).send("Invalid signature");
    } else {
      throw error;
    }
  }
});

app.listen(8000, () => {
  console.log("Webhook server is running on port 8000");
});

// 在同一个 OpenAI 项目中，如果 Webhook endpoint 订阅了 response.completed，该项目里完成并触发此事件的后台响应都会向这个 endpoint 发送通知。在同一个 OpenAI 项目中，如果 Webhook endpoint 订阅了 response.completed，该项目里完成并触发此事件的后台响应都会向这个 endpoint 发送通知。

// 1. 创建后台任务时，把响应 ID 和你自己的任务信息保存起来：
// 2.每个后台响应都有自己的 response.id。Webhook 通知的 event.data.id 就是对应响应的 ID，因此可以用它区分任务。每个后台响应都有自己的 response.id。Webhook 通知的 event.data.id 就是对应响应的 ID，因此可以用它区分任务。
// 3. 创建后台任务时，把响应 ID 和你自己的任务信息保存起来：保存到数据库


// OpenAI Platform 的地址是 https://platform.openai.com。Webhook 设置页通常可以直接打开：https://platform.openai.com/settings/project/webhooks。

// 操作步骤：
// 1. 登录 Platform，确认当前选中的是创建后台任务时使用的项目。
// 2. 打开上面的 Webhooks 设置页；也可以从项目设置中找到 Webhooks。
// 3. 点击 Create。
// 4. 填写名称，例如 response-completed。
// 5. 在 URL 中填你的服务公网地址，例如 https://你的域名/webhook。
// 6. 在事件列表中选择 response.completed，然后创建。
// 7. 保存页面显示的 signing secret，并放到服务器环境变量 OPENAI_WEBHOOK_SECRET。创建后这个 secret 可能不会再次显示。