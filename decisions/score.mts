//score: 按有序等级评估输入，例如评估问题的严重程度。按有序等级评估输入，例如评估问题的严重程度。

import OpenAI from "openai";

const client = new OpenAI();

const decision = await client.decisions.create({
  "model": "gpt-6-luna",
  "input": "The Export button does nothing in Safari. I can still download the report by opening it in Chrome, but switching browsers is inconvenient.",
  "questions": [
    {
      "type": "score",
      "instructions": "Rate how much this bug prevents the user from completing their task, using the severity levels below.",
      "levels": [
        {
          "label": "Cosmetic",
          "description": "A visual issue that does not affect completing the task."
        },
        {
          "label": "Workaround available",
          "description": "The task is disrupted, but the user can complete it using a workaround."
        },
        {
          "label": "Fully blocked",
          "description": "The user cannot complete the task and has no workaround."
        }
      ]
    }
  ]
});

console.log(decision.answers);



// 返回值

//这是一个 score 类型的 Decision 结果。这里的最终评分是 score: 1，对应的标签是 “Workaround available”（有可行的临时解决办法）。

//probabilities 是模型对每个评分等级的概率分布：

// 注意：value 在这里是每个评分等级的编号；最终选出的等级看顶层 score 字段。 
// 如果各等级概率分散，score 也可能是小数，因为它是按概率加权得出的评分。因此不要只按 score 是否等于某个整数来判断时，可以同时查看 probabilities。注意：value 在这里是每个评分等级的编号；最终选出的等级看顶层 score 字段。 如果各等级概率分散，score 也可能是小数，因为它是按概率加权得出的评分。因此不要只按 score 是否等于某个整数来判断时，可以同时查看 probabilities。

// {
//   "model": "gpt-6-luna",
//   "answers": [
//     {
//       "type": "score",
//       "name": null,
//       "score": 1,
//       "probabilities": [
//         {
//           "value": 0,
//           "label": "Cosmetic",
//           "probability": 0
//         },
//         {
//           "value": 1,
//           "label": "Workaround available",
//           "probability": 1
//         },
//         {
//           "value": 2,
//           "label": "Fully blocked",
//           "probability": 0
//         }
//       ],
//       "confidence": 1
//     }
//   ],
//   "usage": {
//     "input_tokens": 190,
//     "input_tokens_details": {
//       "cached_tokens": 0,
//       "cache_write_tokens": 0
//     },
//     "output_tokens": 0,
//     "output_tokens_details": {
//       "reasoning_tokens": 0
//     },
//     "total_tokens": 190
//   }
// }