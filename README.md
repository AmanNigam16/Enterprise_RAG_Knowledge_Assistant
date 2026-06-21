# Enterprise Knowledge Assistant

A portfolio-ready full-stack RAG application for uploading PDF, DOCX, and TXT documents, indexing them with embeddings, and chatting with citation-backed answers.

## Stack

- Next.js App Router + TypeScript
- Supabase Postgres, pgvector, and Storage
- Vercel AI SDK v6
- Google Gemini chat and embeddings
- shadcn-style UI primitives and AI Elements-style markdown rendering

## Setup

1. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
2. Create a private Supabase Storage bucket named `documents`.
3. Copy `.env.example` to `.env.local` and fill in the values, including `GEMINI_API_KEY`.
4. Install dependencies and run the app:

```bash
npm install
npm run dev
```

## RAG Flow

1. Upload a PDF, DOCX, or TXT file.
2. The server stores the original file, extracts text, chunks it with overlap, embeds each chunk with Gemini, and stores the vectors in `document_chunks`.
3. Chat questions are embedded, matched through the `match_document_chunks` RPC, injected into the model prompt, and answered with `[S1]` style citations.

## Tests

```bash
npm test
```
