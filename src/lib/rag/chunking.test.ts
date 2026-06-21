import { describe, expect, it } from "vitest";
import { chunkSections, estimateTokens, normalizeText } from "@/lib/rag/chunking";

describe("chunkSections", () => {
  it("returns no chunks for empty text", () => {
    expect(chunkSections([{ text: "   \n\n" }])).toEqual([]);
  });

  it("keeps short text as one chunk with metadata", () => {
    const chunks = chunkSections([{ text: "A short paragraph.", page: 3 }]);

    expect(chunks).toHaveLength(1);
    expect(chunks[0].content).toBe("A short paragraph.");
    expect(chunks[0].metadata.page).toBe(3);
    expect(chunks[0].chunkIndex).toBe(0);
  });

  it("splits long paragraph groups while preserving overlap", () => {
    const paragraphs = Array.from({ length: 20 }, (_, index) => `Paragraph ${index} ${"word ".repeat(25)}`);
    const chunks = chunkSections([{ text: paragraphs.join("\n\n"), section: "fixture" }], {
      chunkSize: 500,
      overlap: 80,
    });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.metadata.section === "fixture")).toBe(true);
    expect(chunks[1].content.length).toBeGreaterThan(80);
  });
});

describe("text helpers", () => {
  it("normalizes whitespace", () => {
    expect(normalizeText("Hello   world\r\n\r\n\r\nNext")).toBe("Hello world\n\nNext");
  });

  it("estimates tokens from words", () => {
    expect(estimateTokens("one two three four")).toBe(6);
  });
});
