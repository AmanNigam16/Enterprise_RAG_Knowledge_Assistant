export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type DocumentStatus = "processing" | "ready" | "failed";

export type Database = {
  public: {
    Tables: {
      documents: {
        Row: {
          id: string;
          name: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          status: DocumentStatus;
          chunk_count: number;
          token_count: number;
          error_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          status?: DocumentStatus;
          chunk_count?: number;
          token_count?: number;
          error_message?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["documents"]["Insert"]> & {
          updated_at?: string;
        };
      };
      document_chunks: {
        Row: {
          id: string;
          document_id: string;
          chunk_index: number;
          content: string;
          token_count: number;
          metadata: Json;
          embedding: string;
          created_at: string;
        };
        Insert: {
          document_id: string;
          chunk_index: number;
          content: string;
          token_count: number;
          metadata?: Json;
          embedding: string;
        };
        Update: Partial<Database["public"]["Tables"]["document_chunks"]["Insert"]>;
      };
      conversations: {
        Row: {
          id: string;
          title: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title?: string;
        };
        Update: {
          title?: string;
          updated_at?: string;
        };
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: "user" | "assistant";
          content: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          conversation_id: string;
          role: "user" | "assistant";
          content: string;
          metadata?: Json;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
      };
    };
    Functions: {
      match_document_chunks: {
        Args: {
          query_embedding: string;
          match_count?: number;
          document_ids?: string[] | null;
        };
        Returns: Array<{
          id: string;
          document_id: string;
          document_name: string;
          content: string;
          metadata: Json;
          similarity: number;
        }>;
      };
    };
  };
};
