import { NextResponse } from "next/server";
import { hasSupabaseEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { chunkSections } from "@/lib/rag/chunking";
import { embedChunks, toVectorLiteral } from "@/lib/rag/embeddings";
import { extractTextFromFile } from "@/lib/rag/extract";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_EXTENSIONS = new Set(["pdf", "docx", "txt"]);
const STORAGE_BUCKET = "documents";

export async function POST(req: Request) {
  if (!hasSupabaseEnv()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 },
    );
  }

  const formData = await req.formData();
  const files = formData.getAll("files").filter((value): value is File => value instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "Upload at least one PDF, DOCX, or TXT file." }, { status: 400 });
  }

  const results = [];
  for (const file of files) {
    results.push(await ingestFile(file));
  }

  const failed = results.filter((result) => result.status === "failed");
  return NextResponse.json({ documents: results, failed: failed.length });
}

async function ingestFile(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return {
      name: file.name,
      status: "failed",
      error: "Unsupported file type. Upload PDF, DOCX, or TXT.",
    };
  }

  const supabase = getSupabaseAdmin();
  const storagePath = `${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;

  const { error: uploadError } = await supabase.storage.from(STORAGE_BUCKET).upload(storagePath, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });

  if (uploadError) {
    return { name: file.name, status: "failed", error: uploadError.message };
  }

  const { data: document, error: insertError } = await supabase
    .from("documents")
    .insert({
      name: file.name,
      storage_path: storagePath,
      mime_type: file.type || "application/octet-stream",
      size_bytes: file.size,
      status: "processing",
    })
    .select()
    .single();

  if (insertError || !document) {
    await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
    return {
      name: file.name,
      status: "failed",
      error: insertError?.message ?? "Could not create document record.",
    };
  }

  try {
    const sections = await extractTextFromFile(file);
    const chunks = chunkSections(sections);

    if (chunks.length === 0) {
      throw new Error("No readable text was found in this document.");
    }

    const embeddings = await embedChunks(chunks.map((chunk) => chunk.content));
    const rows = chunks.map((chunk, index) => ({
      document_id: document.id,
      chunk_index: chunk.chunkIndex,
      content: chunk.content,
      token_count: chunk.tokenCount,
      metadata: chunk.metadata,
      embedding: toVectorLiteral(embeddings[index]),
    }));

    for (let index = 0; index < rows.length; index += 50) {
      const batch = rows.slice(index, index + 50);
      const { error: chunkError } = await supabase.from("document_chunks").insert(batch);
      if (chunkError) throw new Error(chunkError.message);
    }

    const tokenCount = chunks.reduce((total, chunk) => total + chunk.tokenCount, 0);
    const { data: updated, error: updateError } = await supabase
      .from("documents")
      .update({
        status: "ready",
        chunk_count: chunks.length,
        token_count: tokenCount,
        error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", document.id)
      .select()
      .single();

    if (updateError) throw new Error(updateError.message);
    return updated;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Document ingestion failed.";
    await supabase
      .from("documents")
      .update({
        status: "failed",
        error_message: message,
        updated_at: new Date().toISOString(),
      })
      .eq("id", document.id);

    return { ...document, status: "failed", error_message: message };
  }
}

function sanitizeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9.\-_]+/g, "-").replace(/-+/g, "-");
}
