import { AssistantCloud } from "@assistant-ui/react";
import { auth } from "@clerk/nextjs/server";

export const POST = async (req: Request) => {
  const { userId } = await auth();

  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Workspace ID = user ID (one workspace per user)
  const assistantCloud = new AssistantCloud({
    apiKey: process.env.ASSISTANT_API_KEY!,
    userId,
    workspaceId: userId,
  });

  const { token } = await assistantCloud.auth.tokens.create();
  return new Response(token);
};

