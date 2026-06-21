import { describe, expect, it } from "vitest";

import { extractTextFromFile } from "@/lib/rag/extract";

describe("extractTextFromFile", () => {
  it("extracts text from a PDF using the serverless-safe embedded worker", async () => {
    const pdf = new File([createPdf("Vercel PDF ingestion is working")], "sample.pdf", {
      type: "application/pdf",
    });

    const sections = await extractTextFromFile(pdf);

    expect(sections).toEqual([
      expect.objectContaining({
        page: 1,
        text: expect.stringContaining("Vercel PDF ingestion is working"),
      }),
    ]);
  });
});

function createPdf(text: string) {
  const stream = `BT\n/F1 18 Tf\n72 720 Td\n(${text}) Tj\nET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];

  let output = "%PDF-1.4\n";
  const offsets = [0];

  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output, "utf8"));
    output += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(output, "utf8");
  output += "xref\n0 6\n0000000000 65535 f \n";
  output += offsets
    .slice(1)
    .map((offset) => `${offset.toString().padStart(10, "0")} 00000 n \n`)
    .join("");
  output += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(output, "utf8");
}
