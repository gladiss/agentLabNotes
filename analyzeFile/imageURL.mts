import OpenAI from "openai";
const client = new OpenAI();
const model = "gpt-6-luna";

// type: "input_image" is used to specify that the input is an image, and "image_url" is used to provide the URL of the image to be analyzed. The "detail" field can be set to "auto" to let the model determine the level of detail needed for the analysis.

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
          image_url:
            "https://openai-documentation.vercel.app/images/cat_and_otter.png",
          detail: "auto",
        },
      ],
    },
  ],
});

console.log(response.output_text);

// type: input_file 

const fileURL = "https://www.berkshirehathaway.com/letters/2024ltr.pdf";

const responseFile = await client.responses.create({
  model,
  input: [
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: "Analyze the letter and provide a summary of the key points.",
        },
        {
          type: "input_file",
          file_url: fileURL,
        },
      ],
    },
  ],
});

console.log(responseFile.output_text);