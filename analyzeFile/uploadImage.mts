import OpenAI from "openai";
const client = new OpenAI();
const model = "gpt-6-luna";
import fs from "fs";

const image = await client.files.create({
    file: fs.createReadStream("analyzeFile/lamb.jpg"),
    purpose: 'user_data'
});

const response = await client.responses.create({
    model,
    input: [
        {
            role: "user",
            content: [
                {
                    type: "input_text",
                    text: "What is in this image?",
                },
                {
                    type: "input_image",
                    file_id: image.id,
                    detail: "auto",
                },
            ],
        },
    ],
});

console.log(response.output_text);