export type ExtractedSection = {
  text: string;
  page?: number;
  section?: string;
};

export type DocumentChunk = {
  content: string;
  chunkIndex: number;
  tokenCount: number;
  metadata: {
    page?: number;
    section?: string;
    startOffset: number;
    endOffset: number;
  };
};

export type RetrievedChunk = {
  id: string;
  documentId: string;
  documentName: string;
  content: string;
  similarity: number;
  metadata: {
    page?: number;
    section?: string;
    [key: string]: unknown;
  };
};

export type CitationSource = {
  id: string;
  label: string;
  documentId: string;
  documentName: string;
  excerpt: string;
  similarity: number;
  page?: number;
  section?: string;
};
