import OpenAI from "openai";

const client = new OpenAI();

const qualityRules = `这里放完整的商品质检规则。
例如：检查外壳裂纹、屏幕划痕、接口变形等。
请根据规则判断，不要把光线反射误判成划痕。
（实际内容需要足够长，整个共享 input 前缀至少达到 1,024 个 token。）`;

const referenceImageUrl = "https://example.com/product-reference.jpg";

const productSpec = {
  productId: "ABC-100",
  color: "black",
  expectedPorts: ["USB-C", "HDMI"],
  expectedScreenSizeInches: 14,
};

async function inspectBatch(batchDescription: string, photoUrl: string) {
  return client.decisions.create({
    model: "gpt-6-luna",

    // 每次请求保持相同的共享证据，形成可复用前缀
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: `质检规则：\n${qualityRules}`,
          },
          {
            type: "input_image",
            image_url: referenceImageUrl,
          },
          {
            type: "input_json",
            data: productSpec,
          },
        ],
      },
    ],

    // 每次变化的批次描述和图片放在 question 指令中
    questions: [
      {
        type: "predicate",
        name: "batch_passes_quality_check",
        instructions: [
          {
            type: "input_text",
            text:
              `检查以下批次是否符合 input 中的质检规则和产品规格：${batchDescription}`,
          },
          {
            type: "input_image",
            image_url: photoUrl,
          },
        ],
      },
    ],
  });
}

const first = await inspectBatch(
  "批次一：用户报告左侧外壳有细小裂纹。",
  "https://example.com/batch-1.jpg",
);

const second = await inspectBatch(
  "批次二：用户报告屏幕边缘有划痕。",
  "https://example.com/batch-2.jpg",
);

console.log("第二次请求的缓存用量：", second.usage?.input_tokens_details);