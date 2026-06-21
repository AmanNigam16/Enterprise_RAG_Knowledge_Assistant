import type { CitationSource, RetrievedChunk } from "@/lib/rag/types";

export function buildCitationSources(chunks: RetrievedChunk[]): CitationSource[] {
  return chunks.map((chunk, index) => ({
    id: chunk.id,
    label: `S${index + 1}`,
    documentId: chunk.documentId,
    documentName: chunk.documentName,
    excerpt: createExcerpt(chunk.content),
    similarity: chunk.similarity,
    page: typeof chunk.metadata.page === "number" ? chunk.metadata.page : undefined,
    section: typeof chunk.metadata.section === "string" ? chunk.metadata.section : undefined,
  }));
}

export function buildContextBlock(sources: CitationSource[], chunks: RetrievedChunk[]) {
  return sources
    .map((source, index) => {
      const chunk = chunks[index];
      const location = source.page ? `page ${source.page}` : source.section ?? "document section";

      return `[${source.label}] ${source.documentName} (${location}, similarity ${source.similarity.toFixed(
        3,
      )})\n${chunk.content}`;
    })
    .join("\n\n---\n\n");
}

export function createExcerpt(text: string, maxLength = 260) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;

  return `${normalized.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}
