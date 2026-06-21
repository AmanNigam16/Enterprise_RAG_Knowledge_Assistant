import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { requireEnv } from "@/lib/env";

export function getChatModel() {
  const google = createGoogleGenerativeAI({
    apiKey: requireEnv("GEMINI_API_KEY"),
  });

  return google(process.env.RAG_CHAT_MODEL ?? "gemini-2.5-flash");
}
