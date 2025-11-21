import { google } from "@ai-sdk/google";
import {
  streamText,
  convertToModelMessages,
  tool,
  stepCountIs,
  type UIMessage,
} from "ai";
import {
  searchProducts,
  searchProductsSchema,
} from "@/lib/weaviate-tool";

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const result = await streamText({
    model: google("gemini-2.5-flash"),
    system: "You are a helpful food and nutrition assistant. When you use the searchProducts tool and receive results, ALWAYS provide a user-friendly formatted response that explains the products you found. Never just return the raw tool results - format them nicely with product names, health scores, and nutritional highlights.",
    messages: convertToModelMessages(messages),
    tools: {
      searchProducts: tool({
        description:
          "Search for food products using Weaviate's intelligent Query Agent. Use this when users ask about food products, nutrition facts, health scores, ingredients, dietary restrictions (gluten-free, artificial sweeteners, etc.), or want to compare products. The Query Agent automatically understands complex queries and performs the most relevant searches. The database contains detailed nutritional information, health scores (NDS, NBS, IQM), and ingredient flags.",
        inputSchema: searchProductsSchema,
        execute: async ({ query }) => {
          const result = await searchProducts({ query });
          console.log("Query Agent executed successfully, found:", result.products?.length, "products");
          return result;
        },
      }),
    },
    stopWhen: stepCountIs(5),
  });

  return result.toUIMessageStreamResponse({
    sendReasoning: true,
  });
}
