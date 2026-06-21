import { getSupabaseAdmin } from "@/lib/supabase/server";
import { embedQuery, toVectorLiteral } from "@/lib/rag/embeddings";
import type { RetrievedChunk } from "@/lib/rag/types";

type MatchRow = {
  id: string;
  document_id: string;
  document_name: string;
  content: string;
  metadata: unknown;
  similarity: number;
};

export async function retrieveRelevantChunks(query: string, documentIds?: string[]) {
  const embedding = await embedQuery(query);
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("match_document_chunks", {
    query_embedding: toVectorLiteral(embedding),
    match_count: 8,
    document_ids: documentIds?.length ? documentIds : null,
  });

  if (error) {
    throw new Error(`Vector retrieval failed: ${error.message}`);
  }

  return ((data ?? []) as MatchRow[]).map(
    (row): RetrievedChunk => ({
      id: row.id,
      documentId: row.document_id,
      documentName: row.document_name,
      content: row.content,
      similarity: row.similarity,
      metadata: toMetadata(row.metadata),
    }),
  );
}

function toMetadata(value: unknown): RetrievedChunk["metadata"] {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }

  return value as RetrievedChunk["metadata"];
}
