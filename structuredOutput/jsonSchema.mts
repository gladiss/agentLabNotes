import OpenAI from "openai";
const client = new OpenAI();
const model = "gpt-6-luna";

const response = await client.responses.create({
  model,
  input: "Jane, 54 years old",
  text: {
    format: {
      type: "json_schema",
      name: "person",
      strict: true,
      schema: {
        type: "object",
        properties: {
          name: {
            type: "string",
            minLength: 1,
          },
          age: {
            type: "number",
            minimum: 0,
            maximum: 130,
          },
        },
        required: ["name", "age"],
        additionalProperties: false,
      },
    },
  },
});

console.log(response.output_text, 'response.output_text'); // 返回json 字符串

const person = JSON.parse(response.output_text); // 转化为js 对象

console.log(person, 'JSON.parse(response.output_text)');      // { name: 'Jane', age: 54 }
console.log(person.name, 'person.name'); // Jane
console.log(person.age, 'person.age');  // 54