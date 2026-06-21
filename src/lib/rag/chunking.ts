import type { DocumentChunk, ExtractedSection } from "@/lib/rag/types";

const DEFAULT_CHUNK_SIZE = 1200;
const DEFAULT_OVERLAP = 180;

export function estimateTokens(text: string) {
  return Math.ceil(text.trim().split(/\s+/).filter(Boolean).length * 1.35);
}

export function chunkSections(
  sections: ExtractedSection[],
  options: { chunkSize?: number; overlap?: number } = {},
): DocumentChunk[] {
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const overlap = options.overlap ?? DEFAULT_OVERLAP;
  const chunks: DocumentChunk[] = [];

  for (const section of sections) {
    const normalized = normalizeText(section.text);
    if (!normalized) continue;

    const paragraphs = normalized.split(/\n{2,}/).filter(Boolean);
    let buffer = "";
    let startOffset = 0;
    let cursor = 0;

    for (const paragraph of paragraphs) {
      const next = buffer ? `${buffer}\n\n${paragraph}` : paragraph;

      if (next.length > chunkSize && buffer) {
        pushChunk(chunks, buffer, section, startOffset, cursor);
        const carry = buffer.slice(Math.max(0, buffer.length - overlap));
        buffer = carry ? `${carry}\n\n${paragraph}` : paragraph;
        startOffset = Math.max(0, cursor - carry.length);
      } else {
        buffer = next;
      }

      cursor += paragraph.length + 2;
    }

    if (buffer.trim()) {
      pushChunk(chunks, buffer, section, startOffset, cursor);
    }
  }

  return chunks.map((chunk, index) => ({
    ...chunk,
    chunkIndex: index,
  }));
}

export function normalizeText(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function pushChunk(
  chunks: DocumentChunk[],
  content: string,
  section: ExtractedSection,
  startOffset: number,
  endOffset: number,
) {
  const trimmed = content.trim();
  if (!trimmed) return;

  chunks.push({
    content: trimmed,
    chunkIndex: chunks.length,
    tokenCount: estimateTokens(trimmed),
    metadata: {
      page: section.page,
      section: section.section,
      startOffset,
      endOffset,
    },
  });
}
