import type { ExtractedSection } from "@/lib/rag/types";

export async function extractTextFromFile(file: File): Promise<ExtractedSection[]> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());

  if (extension === "txt" || file.type === "text/plain") {
    return [{ text: buffer.toString("utf8"), section: file.name }];
  }

  if (extension === "docx" || file.type.includes("wordprocessingml")) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return [{ text: result.value, section: file.name }];
  }

  if (extension === "pdf" || file.type === "application/pdf") {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    await parser.destroy();
    return splitPdfText(result.text);
  }

  throw new Error("Unsupported file type. Upload a PDF, DOCX, or TXT file.");
}

function splitPdfText(text: string): ExtractedSection[] {
  const pages = text.split(/\f/g).filter((page) => page.trim().length > 0);
  if (pages.length === 0) return [{ text, page: 1 }];

  return pages.map((pageText, index) => ({
    text: pageText,
    page: index + 1,
  }));
}
