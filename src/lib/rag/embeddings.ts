import { embed, embedMany } from "ai";
import { createGoogleGenerativeAI, type GoogleEmbeddingModelOptions } from "@ai-sdk/google";
import { requireEnv } from "@/lib/env";

const GEMINI_EMBEDDING_DIMENSIONS = 1536;

export function getEmbeddingModel() {
  const google = createGoogleGenerativeAI({
    apiKey: requireEnv("GEMINI_API_KEY"),
  });

  return google.embedding(process.env.RAG_EMBEDDING_MODEL ?? "gemini-embedding-001");
}

export async function embedQuery(value: string) {
  const { embedding } = await embed({
    model: getEmbeddingModel(),
    value,
    providerOptions: {
      google: {
        outputDimensionality: GEMINI_EMBEDDING_DIMENSIONS,
        taskType: "RETRIEVAL_QUERY",
      } satisfies GoogleEmbeddingModelOptions,
    },
  });

  return embedding;
}

export async function embedChunks(values: string[]) {
  if (values.length === 0) return [];

  const { embeddings } = await embedMany({
    model: getEmbeddingModel(),
    values,
    providerOptions: {
      google: {
        outputDimensionality: GEMINI_EMBEDDING_DIMENSIONS,
        taskType: "RETRIEVAL_DOCUMENT",
      } satisfies GoogleEmbeddingModelOptions,
    },
  });

  return embeddings;
}

export function toVectorLiteral(embedding: number[]) {
  return `[${embedding.join(",")}]`;
}
