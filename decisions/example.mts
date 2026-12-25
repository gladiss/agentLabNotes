// Decisions 可以检查一段对话记录，包括工具调用和工具返回的结果，并据此回答你设置的判断问题。
// **它不会替你运行工具，也不会根据答案自动执行操作；你的应用读取 answers 后，决定接下来做什么


import OpenAI from "openai";

const client = new OpenAI();

// 模拟天气工具；接入真实天气 API 后再替换这里
async function getWeather(location: string, units: string) {
  return {
    location,
    temperature: units === "celsius" ? 18 : 64,
    units,
    conditions: "局部多云",
  };
}

// 1. 你的程序真正执行天气查询
const weather = await getWeather("巴黎", "celsius");

// 2. 假设这是前面某个助手生成的回答
const assistantAnswer = "巴黎现在是 18°C，局部多云。";

// 3. 把对话、工具调用记录和工具结果交给 Decisions 判断
const decision = await client.decisions.create({
  model: "gpt-6-luna",
  input: [
    {
      role: "user",
      content: "巴黎现在天气怎么样？",
    },
    {
      type: "function_call",
      call_id: "weather-call-1",
      name: "get_weather",
      arguments: JSON.stringify({
        location: "巴黎",
        units: "celsius",
      }),
    },
    {
      type: "function_call_output",
      call_id: "weather-call-1",
      output: JSON.stringify(weather),
    },
    {
      role: "assistant",
      content: assistantAnswer,
    },
  ],
  questions: [
    {
      type: "predicate",
      name: "answer_matches_tool_result",
      instructions: "助手的回答是否与 get_weather 工具返回的数据一致？",
    },
  ],
});

console.log(decision.answers);