import { NextResponse } from "next/server";
import { hasSupabaseEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasSupabaseEnv()) {
    return NextResponse.json(
      { conversation: null, messages: [], setupRequired: true },
      { status: 200 },
    );
  }

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();
  const [{ data: conversation, error: conversationError }, { data: messages, error: messagesError }] =
    await Promise.all([
      supabase.from("conversations").select("*").eq("id", id).single(),
      supabase.from("messages").select("*").eq("conversation_id", id).order("created_at"),
    ]);

  if (conversationError) {
    return NextResponse.json({ error: conversationError.message }, { status: 404 });
  }

  if (messagesError) {
    return NextResponse.json({ error: messagesError.message }, { status: 500 });
  }

  return NextResponse.json({ conversation, messages: messages ?? [] });
}
