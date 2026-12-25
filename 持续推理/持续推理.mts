

// 例子：规划足球赛程

// 例如你这段代码里的足球赛程：
// 1. 生成初版 11 周赛程。
// 2. 检查每队是否每周只踢一场、是否都遇到其他队、主客场是否平衡。
// 3. 发现冲突后修改赛程。
// 4. 再检查所有约束，最后给出结果。

// 这类“生成—验证—修正”的工作比一次回答更适合持续推理。其他例子包括大型代码迁移、复杂排班、长时间运行的分析或需要多轮测试的方案

import OpenAI from "openai";

const client = new OpenAI();

let response = await client.responses.create({
  model: "gpt-6.3-astra",
  background: true,
  input:
    "Schedule an 11-week soccer season for 12 teams. Each team plays once a week and faces every other team once. Balance home and away games and check for conflicts.",
  tools: [{ type: "clock" }],  // clock 为模型提供当前时间
  reasoning: { experimental: { persistent: { deadline: "24h" } } },
});

// 创建模型响应时，将 reasoning.experimental.persistent.deadline 设为 "24h"，
// 这是目前唯一支持的值。添加托管的 clock 工具，并且不要设置推理强度。


// 举例子：
// 第 1 次请求：开始排赛程
// 模型：调用检查场地工具

// 程序：执行工具，并保存工具结果

// 第 2 次请求：提交工具结果，要求模型继续检查冲突



const model = "gpt-6.3-astra";

const tools: OpenAI.Responses.Tool[] = [
  { type: "clock" },
  {
    type: "function",
    name: "check_venues",
    description: "检查赛程中每场比赛的场地是否可用。",
    parameters: {
      type: "object",
      properties: {
        matches: {
          type: "array",
          items: {
            type: "object",
            properties: {
              week: { type: "number" },
              home: { type: "string" },
              away: { type: "string" },
              venue: { type: "string" },
              date: { type: "string" },
            },
            required: ["week", "home", "away", "venue", "date"],
            additionalProperties: false,
          },
        },
      },
      required: ["matches"],
      additionalProperties: false,
    },
    strict: true,
  },
];

// 模拟场地系统：真实项目里应查询数据库或场地预订 API。
async function checkVenues(
  matches: Array<{
    week: number;
    home: string;
    away: string;
    venue: string;
    date: string;
  }>,
) {
  const conflicts = matches
    .filter((match) => match.venue === "球场 A" && match.date === "2026-07-04")
    .map((match) => ({
      week: match.week,
      venue: match.venue,
      date: match.date,
      reason: "球场 A 在这一天已被预订",
    }));

  return {
    available: conflicts.length === 0,
    conflicts,
  };
}

const reasoning = {
  experimental: {
    persistent: { deadline: "24h" as const },
  },
};

let response = await client.responses.create({
  model,
  background: true,
  reasoning,
  tools,
  input:
    "为 12 支球队安排 11 周赛程，每队每周一场、每对球队交手一次。安排场地和日期后，调用 check_venues 检查场地冲突；如果有冲突，修改赛程并再次检查。最后给出赛程和检查结果。",
});

console.log("第 1 次请求已提交，状态：", response.status);

while (response.status === "queued" || response.status === "in_progress") {
  const calls = response.output.filter(
    (item) => item.type === "function_call",
  );

  if (calls.length > 0) {
    const outputs: OpenAI.Responses.ResponseInputItem[] = [];

    for (const call of calls) {
      if (call.name !== "check_venues") {
        throw new Error(`未知工具：${call.name}`);
      }

      const args = JSON.parse(call.arguments) as {
        matches: Array<{
          week: number;
          home: string;
          away: string;
          venue: string;
          date: string;
        }>;
      };

      // 程序执行工具，并把结果保存到 outputs。
      const result = await checkVenues(args.matches);

      console.log("程序执行 check_venues，结果：", result);

      outputs.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(result),
      });
    }

    // 第 2 次（或后续）请求：把工具结果交回模型，让它继续处理。
    response = await client.responses.create({
      model,
      background: true,
      reasoning,
      tools,
      previous_response_id: response.id,
      input: outputs,
    });

    console.log("工具结果已提交，状态：", response.status);
  } else {
    // 当前后台响应还在运行，稍后用同一个响应 ID 查询。
    await new Promise((resolve) => setTimeout(resolve, 3000));
    response = await client.responses.retrieve(response.id);
  }
}

if (response.status === "completed") {
  console.log("\n最终结果：");
  console.log(response.output_text);
} else {
  console.error("响应未完成：", response.status);
  console.dir(response.incomplete_details, { depth: null });
}


// 第 1 次请求
//   → 模型开始安排赛程
//   → 模型返回 check_venues 工具调用

// 程序
//   → 解析 arguments
//   → 执行 checkVenues()
//   → 得到场地检查结果

// 第 2 次请求
//   → previous_response_id 指向上次响应
//   → input 传回 function_call_output 和相同的 call_id
//   → 模型根据结果修正赛程，或给出最终回答