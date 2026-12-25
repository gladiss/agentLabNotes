import OpenAI from "openai";

const client = new OpenAI();
const ROOT = "/root";
const proposals = {
  alpha: { estimated_weeks: 6, risk: "medium" },
  beta: { estimated_weeks: 8, risk: "low" },
};

const tools: OpenAI.Beta.Responses.BetaTool[] = [
  {
    type: "function",
    name: "get_proposal",
    description:
      "Return details for a proposal that the agents should compare.",
    parameters: {
      type: "object",
      properties: {
        proposal: {
          type: "string",
          enum: ["alpha", "beta"],
        },
      },
      required: ["proposal"],
      additionalProperties: false,
    },
    strict: true,
  },
];

const history: (
  | OpenAI.Beta.Responses.BetaResponseInputItem
  | OpenAI.Beta.Responses.BetaResponseOutputItem
)[] = [
  {
    role: "user",
    content: "Compare proposal alpha and proposal beta.",
  },
];

function agentName(item: OpenAI.Beta.Responses.BetaResponseOutputItem) {
  return item.agent?.agent_name ?? ROOT;
}

function processToolCall(name: string, argumentsJson: string) {
  if (name !== "get_proposal") {
    throw new Error(`Unknown tool: ${name}`);
  }
  const { proposal }: { proposal: unknown } = JSON.parse(argumentsJson);

  if (proposal !== "alpha" && proposal !== "beta")
    throw new Error(`Unknown proposal: ${proposal}`);
  return JSON.stringify(proposals[proposal]);
}

while (true) {
  let outputItems: OpenAI.Beta.Responses.BetaResponseOutputItem[] = [];
  let completed = false;
  const itemAgents = new Map();

  const stream = await client.beta.responses.create({
    model: "gpt-6.2-sol",
    // HTTP tool results arrive in the next request. Waiting for an agent that
    // needs those results would prevent this response from ending.
    instructions:
      "Use separate subagents to look up each proposal. After spawning them, " +
      "finish your own turn without calling wait_agent so the HTTP caller can " +
      "supply their get_proposal results. When those results are present in " +
      "the conversation, compare the subagents' findings and give the final answer.",
    // Replay Beta output unchanged, including agent metadata. The SDK input
    // union is narrower than the agent_message content returned by the API.
    input: history as OpenAI.Beta.Responses.BetaResponseInput,
    tools,
    store: false,
    multi_agent: {
      enabled: true,
      max_concurrent_subagents: 3,
    },
    stream: true,
    betas: ["responses_multi_agent=v1"],
  });

  for await (const event of stream) {
    if (event.type === "response.output_item.added") {
      itemAgents.set(event.output_index, agentName(event.item));
    } else if (event.type === "response.output_text.delta") {
      const agent = itemAgents.get(event.output_index) ?? ROOT;
      const destination = agent === ROOT ? process.stdout : process.stderr;
      destination.write(
        agent === ROOT ? event.delta : `[${agent}] ${event.delta}`
      );
    } else if (event.type === "response.completed") {
      // The completed response includes hosted-agent replay items that may not
      // appear as individual output_item.done events.
      outputItems = event.response.output;
      completed = true;
      console.error("\nUsage:", event.response.usage);
    } else if (
      event.type === "error" ||
      event.type === "response.failed" ||
      event.type === "response.incomplete"
    ) {
      throw new Error(JSON.stringify(event));
    }
  }

  if (!completed) throw new Error("Stream ended before the response completed");
  const pendingCalls = outputItems.filter(
    (item) => item.type === "function_call"
  );
  history.push(...outputItems);
  for (const call of pendingCalls) {
    history.push({
      type: "function_call_output",
      call_id: call.call_id,
      output: processToolCall(call.name, call.arguments),
    });
  }

  if (pendingCalls.length === 0) break;
}