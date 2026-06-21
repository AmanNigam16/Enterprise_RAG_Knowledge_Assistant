import { describe, expect, it } from "vitest";
import { buildCitationSources, buildContextBlock, createExcerpt } from "@/lib/rag/citations";
import type { RetrievedChunk } from "@/lib/rag/types";

const chunks: RetrievedChunk[] = [
  {
    id: "chunk-1",
    documentId: "doc-1",
    documentName: "Handbook.pdf",
    content: "Employees may renew their contract thirty days before the end date.",
    similarity: 0.91,
    metadata: { page: 4 },
  },
  {
    id: "chunk-2",
    documentId: "doc-2",
    documentName: "Policy.docx",
    content: "All policy exceptions need written approval from the operations team.",
    similarity: 0.82,
    metadata: { section: "Exceptions" },
  },
];

describe("citation helpers", () => {
  it("maps retrieved chunks to stable citation labels", () => {
    const sources = buildCitationSources(chunks);

    expect(sources.map((source) => source.label)).toEqual(["S1", "S2"]);
    expect(sources[0].page).toBe(4);
    expect(sources[1].section).toBe("Exceptions");
  });

  it("builds a prompt context block with source labels", () => {
    const sources = buildCitationSources(chunks);
    const context = buildContextBlock(sources, chunks);

    expect(context).toContain("[S1] Handbook.pdf");
    expect(context).toContain("[S2] Policy.docx");
    expect(context).toContain("similarity 0.910");
  });

  it("truncates long excerpts", () => {
    expect(createExcerpt("x ".repeat(200), 30)).toHaveLength(30);
  });
});
