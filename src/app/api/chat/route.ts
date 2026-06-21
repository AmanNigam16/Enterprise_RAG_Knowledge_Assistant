import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { NextResponse } from "next/server";
import { hasSupabaseEnv } from "@/lib/env";
import { getChatModel } from "@/lib/ai/model";
import { getLastUserText } from "@/lib/chat/messages";
import { buildCitationSources, buildContextBlock } from "@/lib/rag/citations";
import { retrieveRelevantChunks } from "@/lib/rag/retrieval";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type ChatRequest = {
  messages: UIMessage[];
  documentIds?: string[];
  conversationId?: string;
};

export async function POST(req: Request) {
  if (!hasSupabaseEnv()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 },
    );
  }

  const { messages, documentIds, conversationId }: ChatRequest = await req.json();
  const userQuestion = getLastUserText(messages ?? []);

  if (!userQuestion) {
    return NextResponse.json({ error: "Send a question to start the chat." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { count, error: countError } = await supabase
    .from("documents")
    .select("id", { count: "exact", head: true })
    .eq("status", "ready");

  if (countError) {
    return NextResponse.json({ error: countError.message }, { status: 500 });
  }

  if (!count) {
    return NextResponse.json(
      { error: "Upload and index at least one document before asking questions." },
      { status: 400 },
    );
  }

  const activeConversationId = await ensureConversation(conversationId, userQuestion);
  await supabase.from("messages").insert({
    conversation_id: activeConversationId,
    role: "user",
    content: userQuestion,
    metadata: { documentIds: documentIds ?? [] },
  });

  const chunks = await retrieveRelevantChunks(userQuestion, documentIds);
  if (chunks.length === 0) {
    return NextResponse.json(
      { error: "No relevant chunks were found for the selected document scope." },
      { status: 404 },
    );
  }

  const sources = buildCitationSources(chunks);
  const contextBlock = buildContextBlock(sources, chunks);
  const system = [
    "You are an enterprise knowledge assistant answering from an indexed document corpus.",
    "Use only the provided source context. If the answer is not present, say that the documents do not contain enough information.",
    "Cite every factual claim with source labels such as [S1] or [S2].",
    "End with a short 'Sources' section listing the source labels used.",
    "",
    "Retrieved source context:",
    contextBlock,
  ].join("\n");

  const result = streamText({
    model: getChatModel(),
    system,
    messages: await convertToModelMessages(messages),
    onFinish: async ({ text, usage }) => {
      await supabase.from("messages").insert({
        conversation_id: activeConversationId,
        role: "assistant",
        content: text,
        metadata: {
          sources,
          usage,
          model: process.env.RAG_CHAT_MODEL ?? "gemini-2.5-flash",
        },
      });

      await supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", activeConversationId);
    },
  });

  return result.toUIMessageStreamResponse({
    messageMetadata: ({ part }) => {
      if (part.type === "start") {
        return {
          conversationId: activeConversationId,
          sources,
          createdAt: new Date().toISOString(),
        };
      }

      if (part.type === "finish") {
        return {
          conversationId: activeConversationId,
          sources,
        };
      }
    },
  });
}

async function ensureConversation(conversationId: string | undefined, question: string) {
  if (conversationId) return conversationId;

  const supabase = getSupabaseAdmin();
  const title = question.length > 70 ? `${question.slice(0, 67)}...` : question;
  const { data, error } = await supabase
    .from("conversations")
    .insert({ title })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Could not create conversation.");
  }

  return data.id;
}
