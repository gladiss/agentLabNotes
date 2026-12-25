// 提示词缓存。 在多个请求之间复用共享输入，享受缓存折扣。
// Decisions 默认会尝试缓存共享 input 的前缀；前缀至少要有 1,024 个 token，而且后续请求的前缀要保持一致。questions 的内容不计入这个长度，也不会被缓存复用。所以可以变化问题，把相同的放大input 中
//     哪些时候缓存有用？
//     - 每天用同一本长手册评估许多客服工单。
//     - 反复用同一份长合同或产品说明书回答不同的判断问题。
//     - 用一张相同的参考图片，比较多个候选图片；候选图可以放到各自的问题指令里。

import OpenAI from "openai";

const client = new OpenAI();


const policy = `这里放完整的退款政策……`;  // 假设超过1024 token

const first = await client.decisions.create({
  model: "gpt-6-luna",
  input: [
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: `退款政策：\n${policy}`,
        },
      ],
    },
  ],
  questions: [
    {
      type: "predicate",
      name: "refund_allowed_20_days",
      instructions:
        "顾客购买后 20 天申请退款。根据 input 中的退款政策，这位顾客是否符合退款条件？",
    },
  ],
});

const second = await client.decisions.create({
  model: "gpt-6-luna",
  input: [
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: `退款政策：\n${policy}`,
        },
      ],
    },
  ],
  questions: [
    {
      type: "predicate",
      name: "refund_allowed_50_days",
      instructions:
        "顾客购买后 50 天申请退款。根据 input 中的退款政策，这位顾客是否符合退款条件？",
    },
  ],
});


// 检查 second.usage?.input_tokens_details?.cached_tokens 可以看本次实际读取了多少缓存 token。