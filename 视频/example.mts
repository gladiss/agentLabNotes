import OpenAI from "openai";
import { createReadStream } from "node:fs";
import { resolve } from "node:path";

const client = new OpenAI();

async function main() {
  const videoPath = process.argv[2];

  if (!videoPath) {
    throw new Error("请提供 MP4 路径，例如：node analyzeVideo.mts ./rally.mp4");
  }

  // 第一步：上传视频，purpose 设为 user_data
  const file = await client.files.create({
    file: createReadStream(resolve(videoPath)),
    purpose: "user_data",
  });

  console.log("视频已上传，file ID：", file.id);

  // 第二步：把 Files API 返回的 file.id 交给 video_read 工具
  const response = await client.responses.create({
    model: "gpt-6.3-astra",
    tools: [
      {
        type: "video_read",
        execution: "server",
      },
    ],
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_video_reference",
            execution: "server",
            file_id: file.id,
          },
          {
            type: "input_text",
            text:
              "分析这段视频：描述主要事件，并给出关键事件发生的大致时间戳。",
          },
        ],
      },
    ],
  });

  console.log("\n分析结果：");
  console.log(response.output_text);
}

main().catch((error) => {
  console.error("处理视频失败：", error);
  process.exitCode = 1;
});