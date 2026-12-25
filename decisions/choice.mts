
// choice: 选择一个选项，例如部门或内容类别。

import OpenAI from "openai";

const client = new OpenAI();

const decision = await client.decisions.create({
  "model": "gpt-6-luna",
  "input": "I was charged twice for my subscription this month. Could you help me get a refund for the extra charge?",
  "questions": [
    {
      "type": "choice",
      "instructions": "Which team should handle this customer request? Choose the team that best matches the customer's main concern.",
      "choices": [
        {
          "value": "Billing"
        },
        {
          "value": "Technical support"
        },
        {
          "value": "Sales"
        }
      ]
    }
  ]
});

console.log(decision.answers);


// 返回值
// {
//   "model": "gpt-6-luna",
//   "answers": [
//     {
//       "type": "choice",
//       "name": null,
//       "choice": "Billing",
//       "probabilities": [
//         {
//           "value": "Billing",
//           "probability": 1
//         },
//         {
//           "value": "Technical support",
//           "probability": 0
//         },
//         {
//           "value": "Sales",
//           "probability": 0
//         }
//       ],
//       "confidence": 1
//     }
//   ],
//   "usage": {
//     "input_tokens": 147,
//     "input_tokens_details": {
//       "cached_tokens": 0,
//       "cache_write_tokens": 0
//     },
//     "output_tokens": 0,
//     "output_tokens_details": {
//       "reasoning_tokens": 0
//     },
//     "total_tokens": 147
//   }
// }
