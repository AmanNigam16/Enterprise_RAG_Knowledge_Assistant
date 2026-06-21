import { NextResponse } from "next/server";
import { hasSupabaseEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const STORAGE_BUCKET = "documents";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasSupabaseEnv()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 },
    );
  }

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();
  const { data: document, error: readError } = await supabase
    .from("documents")
    .select("storage_path")
    .eq("id", id)
    .single();

  if (readError) {
    return NextResponse.json({ error: readError.message }, { status: 404 });
  }

  const { error: deleteError } = await supabase.from("documents").delete().eq("id", id);
  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  if (document?.storage_path) {
    await supabase.storage.from(STORAGE_BUCKET).remove([document.storage_path]);
  }

  return NextResponse.json({ ok: true });
}
