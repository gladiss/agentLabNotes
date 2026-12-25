// questions.type : predicate
// 判断条件是否成立，例如是否有可见损坏，或某段文字是否相关。

import OpenAI from "openai";

const client = new OpenAI();

const decision = await client.decisions.create({
  model: "gpt-6-luna",
  input:
    "Mochi is curled up in a sunny spot, purring softly and kneading a blanket. Her ears are relaxed and her eyes are half closed.",
  questions: [
    {
      type: "predicate",
      name: "relaxed_and_comfortable",
      instructions: "Mochi the cat is relaxed and comfortable.",
    },
  ],
});

console.log(decision.answers);

//答案会包含一个 probability，表示模型估计这句话为真的概率，例如：

// {
//   "answers": [
//     {
//       "type": "predicate",
//       "name": "relaxed_and_comfortable",
//       "probability": 0.98
//     }
//   ]
// }