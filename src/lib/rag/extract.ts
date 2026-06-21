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
    ensurePdfRuntimePolyfills();
    const [{ PDFParse }, { getData: getEmbeddedWorker }] = await Promise.all([
      import("pdf-parse"),
      import("pdf-parse/worker"),
    ]);

    // pdf.js defaults to a separate worker file, which Vercel does not trace
    // because it is loaded through a runtime-computed import. pdf-parse ships
    // an equivalent worker as a data URL for serverless environments.
    PDFParse.setWorker(getEmbeddedWorker());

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

function ensurePdfRuntimePolyfills() {
  if (typeof globalThis.DOMMatrix !== "undefined") {
    return;
  }

  class DOMMatrixPolyfill {
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;

    constructor(init?: ArrayLike<number> | number[]) {
      if (Array.isArray(init) || ArrayBuffer.isView(init)) {
        const values = Array.from(init as ArrayLike<number>);
        this.a = values[0] ?? 1;
        this.b = values[1] ?? 0;
        this.c = values[2] ?? 0;
        this.d = values[3] ?? 1;
        this.e = values[4] ?? 0;
        this.f = values[5] ?? 0;
      }
    }

    multiplySelf(other: DOMMatrixPolyfill) {
      const a = this.a * other.a + this.c * other.b;
      const b = this.b * other.a + this.d * other.b;
      const c = this.a * other.c + this.c * other.d;
      const d = this.b * other.c + this.d * other.d;
      const e = this.a * other.e + this.c * other.f + this.e;
      const f = this.b * other.e + this.d * other.f + this.f;
      this.a = a;
      this.b = b;
      this.c = c;
      this.d = d;
      this.e = e;
      this.f = f;
      return this;
    }

    preMultiplySelf(other: DOMMatrixPolyfill) {
      const a = other.a * this.a + other.c * this.b;
      const b = other.b * this.a + other.d * this.b;
      const c = other.a * this.c + other.c * this.d;
      const d = other.b * this.c + other.d * this.d;
      const e = other.a * this.e + other.c * this.f + other.e;
      const f = other.b * this.e + other.d * this.f + other.f;
      this.a = a;
      this.b = b;
      this.c = c;
      this.d = d;
      this.e = e;
      this.f = f;
      return this;
    }

    translate(tx = 0, ty = 0) {
      return this.multiplySelf(new DOMMatrixPolyfill([1, 0, 0, 1, tx, ty]));
    }

    scale(sx = 1, sy = sx) {
      return this.multiplySelf(new DOMMatrixPolyfill([sx, 0, 0, sy, 0, 0]));
    }

    invertSelf() {
      const determinant = this.a * this.d - this.b * this.c;
      if (!determinant) {
        return this;
      }

      const a = this.d / determinant;
      const b = -this.b / determinant;
      const c = -this.c / determinant;
      const d = this.a / determinant;
      const e = (this.c * this.f - this.d * this.e) / determinant;
      const f = (this.b * this.e - this.a * this.f) / determinant;
      this.a = a;
      this.b = b;
      this.c = c;
      this.d = d;
      this.e = e;
      this.f = f;
      return this;
    }
  }

  globalThis.DOMMatrix = DOMMatrixPolyfill as typeof globalThis.DOMMatrix;
}
