// 在后台启动一个长时间生成任务，同时实时接收生成事件；
// 如果连接中断，就从上次收到的位置继续读取同一个任务的事件。

// 1. 创建后台流式响应
import OpenAI from "openai";
const client = new OpenAI();

const stream = await client.responses.create({
  model: "gpt-6.3-astra",
  input: "Write a very long novel about otters in space.",
  background: true,
  stream: true,
});


// - background: true：让任务在后台运行。
// - stream: true：通过流逐个接收事件，而不是等全部生成完再一次性拿到。
// - 这个示例使用默认的 soonest 完成时间。后台流式模式目前要求使用默认窗口；选择 2h 或 8h 时，应关闭流式输出。后台模式文档


let cursor = null;
let responseId = null;
for await (const event of stream) {
  console.log(event);
// 保存恢复位置和响应 ID
  if (String(event.type) !== "keepalive") cursor = event.sequence_number;
  if ("response" in event && event.response?.id) responseId = event.response.id;
}

// 如果连接断开，请将最后收到的事件的 sequence_number 作为 starting_after 传入，
// 以恢复事件流。只有在创建响应时启用了流式传输，之后才能流式接收该响应。

// 连接断开后恢复
const resumedStream = await client.responses.retrieve(responseId, {
  stream: true,
  starting_after: cursor,
});

for await (const event of resumedStream) {
  console.log(event);
}