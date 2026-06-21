"use client";

import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Conversation } from "@/components/ai-elements/conversation";
import { Message } from "@/components/ai-elements/message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CitationSource } from "@/lib/rag/types";
import type { Database, DocumentStatus } from "@/lib/supabase/types";
import { cn, formatBytes } from "@/lib/utils";

type DocumentRow = Database["public"]["Tables"]["documents"]["Row"];
type ConversationRow = Database["public"]["Tables"]["conversations"]["Row"];
type MessageMetadata = {
  sources?: CitationSource[];
  conversationId?: string;
};

export default function Home() {
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { messages, sendMessage, status, error, stop } = useChat({
    onFinish: ({ message }) => {
      const metadata = message.metadata as MessageMetadata | undefined;
      if (metadata?.conversationId) setConversationId(metadata.conversationId);
      void refreshConversations();
    },
  });

  const readyDocuments = documents.filter((document) => document.status === "ready");
  const filteredDocuments = useMemo(
    () =>
      documents.filter((document) =>
        document.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [documents, query],
  );

  const latestSources = useMemo(() => {
    const assistantMessages = messages.filter((message) => message.role === "assistant");
    const latest = assistantMessages.at(-1);
    return ((latest?.metadata as MessageMetadata | undefined)?.sources ?? []) as CitationSource[];
  }, [messages]);

  useEffect(() => {
    void refreshDocuments();
    void refreshConversations();
  }, []);

  async function refreshDocuments() {
    setLoadingDocuments(true);
    try {
      const res = await fetch("/api/documents", { cache: "no-store" });
      const payload = await res.json();
      setSetupRequired(Boolean(payload.setupRequired));
      setDocuments(payload.documents ?? []);
    } finally {
      setLoadingDocuments(false);
    }
  }

  async function refreshConversations() {
    const res = await fetch("/api/conversations", { cache: "no-store" });
    if (!res.ok) return;
    const payload = await res.json();
    setConversations(payload.conversations ?? []);
  }

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setNotice(null);

    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append("files", file));

    try {
      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error ?? "Upload failed.");

      setNotice(
        payload.failed
          ? `${payload.failed} document(s) failed during ingestion.`
          : "Documents indexed and ready for questions.",
      );
      await refreshDocuments();
    } catch (uploadError) {
      setNotice(uploadError instanceof Error ? uploadError.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function deleteDocument(id: string) {
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const payload = await res.json();
      setNotice(payload.error ?? "Could not delete document.");
      return;
    }

    setSelectedDocuments((current) => current.filter((documentId) => documentId !== id));
    await refreshDocuments();
  }

  function toggleDocument(id: string) {
    setSelectedDocuments((current) =>
      current.includes(id)
        ? current.filter((documentId) => documentId !== id)
        : [...current, id],
    );
  }

  async function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || status === "streaming" || status === "submitted") return;

    setInput("");
    await sendMessage(
      { text },
      {
        body: {
          documentIds: selectedDocuments,
          conversationId,
        },
      },
    );
  }

  return (
    <main className="grid min-h-screen grid-cols-1 bg-background text-foreground lg:grid-cols-[340px_minmax(0,1fr)_360px]">
      <aside className="border-b bg-card/40 lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col gap-5 p-5">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <BookOpen className="h-4 w-4 text-primary" />
              Enterprise RAG
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">Knowledge Assistant</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Upload internal documents, index them with embeddings, and ask grounded questions.
            </p>
          </div>

          {setupRequired ? (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
              Add Supabase and OpenAI values to <span className="font-mono">.env.local</span>, then
              run the SQL migration.
            </div>
          ) : null}

          <div className="rounded-lg border bg-background/60 p-3">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt,application/pdf,text/plain"
              className="hidden"
              onChange={(event) => void uploadFiles(event.target.files)}
            />
            <Button
              className="w-full"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {uploading ? "Indexing documents" : "Upload documents"}
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">PDF, DOCX, and TXT files are supported.</p>
          </div>

          {notice ? (
            <div className="rounded-lg border bg-secondary/60 p-3 text-sm text-muted-foreground">
              {notice}
            </div>
          ) : null}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Documents</h2>
              <Button variant="ghost" size="icon" onClick={() => void refreshDocuments()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search files"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-1">
              {loadingDocuments ? (
                <DocumentSkeleton />
              ) : filteredDocuments.length ? (
                filteredDocuments.map((document) => (
                  <DocumentItem
                    key={document.id}
                    document={document}
                    selected={selectedDocuments.includes(document.id)}
                    onToggle={() => toggleDocument(document.id)}
                    onDelete={() => void deleteDocument(document.id)}
                  />
                ))
              ) : (
                <EmptyState text="No documents indexed yet." />
              )}
            </div>
          </div>

          <div className="mt-auto space-y-3">
            <h2 className="text-sm font-medium">Recent Conversations</h2>
            <div className="space-y-2">
              {conversations.slice(0, 4).map((conversation) => (
                <div
                  key={conversation.id}
                  className="flex items-center gap-2 rounded-md border bg-background/60 p-2 text-xs text-muted-foreground"
                >
                  <MessageSquareText className="h-3.5 w-3.5 text-primary" />
                  <span className="truncate">{conversation.title}</span>
                </div>
              ))}
              {!conversations.length ? <EmptyState text="Chats will appear after your first answer." /> : null}
            </div>
          </div>
        </div>
      </aside>

      <section className="flex min-h-[70vh] flex-col">
        <header className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Conversational Search</h2>
            <p className="text-sm text-muted-foreground">
              {selectedDocuments.length
                ? `Searching ${selectedDocuments.length} selected document(s)`
                : "Searching all ready documents"}
            </p>
          </div>
          <Badge variant={readyDocuments.length ? "success" : "secondary"}>
            {readyDocuments.length} ready
          </Badge>
        </header>

        <div className="min-h-0 flex-1">
          <Conversation>
            {messages.length ? (
              messages.map((message: UIMessage) => <Message key={message.id} message={message} />)
            ) : (
              <div className="mx-auto mt-20 max-w-xl rounded-lg border bg-card p-6 text-center">
                <CheckCircle2 className="mx-auto h-9 w-9 text-primary" />
                <h3 className="mt-4 text-lg font-semibold">Ask from your document corpus</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Try questions like "What are the renewal terms?" or "Summarize the risks mentioned
                  across these files."
                </p>
              </div>
            )}
          </Conversation>
        </div>

        <form className="border-t bg-card/40 p-4" onSubmit={(event) => void submitQuestion(event)}>
          {error ? (
            <div className="mb-3 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
              {error.message}
            </div>
          ) : null}
          <div className="mx-auto flex max-w-3xl gap-3">
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={
                readyDocuments.length
                  ? "Ask a question about your uploaded documents..."
                  : "Upload and index a document before chatting..."
              }
              disabled={!readyDocuments.length || status === "submitted"}
              className="min-h-14 resize-none"
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            {status === "streaming" || status === "submitted" ? (
              <Button type="button" variant="secondary" size="icon" onClick={() => stop()}>
                <Loader2 className="h-4 w-4 animate-spin" />
              </Button>
            ) : (
              <Button type="submit" size="icon" disabled={!input.trim() || !readyDocuments.length}>
                <Send className="h-4 w-4" />
              </Button>
            )}
          </div>
        </form>
      </section>

      <aside className="border-t bg-card/40 lg:border-l lg:border-t-0">
        <div className="flex h-full flex-col gap-4 p-5">
          <div>
            <h2 className="text-sm font-medium">Answer Sources</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Retrieved chunks are shown here after each answer.
            </p>
          </div>

          <div className="space-y-3 overflow-y-auto pr-1">
            {latestSources.length ? (
              latestSources.map((source) => <SourceCard key={source.id} source={source} />)
            ) : (
              <EmptyState text="Citations will appear after the assistant answers." />
            )}
          </div>
        </div>
      </aside>
    </main>
  );
}

function DocumentItem({
  document,
  selected,
  onToggle,
  onDelete,
}: {
  document: DocumentRow;
  selected: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-background/60 p-3 transition-colors",
        selected && "border-primary/70 bg-primary/5",
      )}
    >
      <button className="flex w-full items-start gap-3 text-left" onClick={onToggle}>
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{document.name}</span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {formatBytes(document.size_bytes)} · {document.chunk_count} chunks ·{" "}
            {document.token_count} tokens
          </span>
        </span>
      </button>
      <div className="mt-3 flex items-center justify-between">
        <StatusBadge status={document.status} />
        <Button variant="ghost" size="icon" onClick={onDelete}>
          <Trash2 className="h-4 w-4 text-muted-foreground" />
        </Button>
      </div>
      {document.error_message ? (
        <p className="mt-2 text-xs text-red-300">{document.error_message}</p>
      ) : null}
    </div>
  );
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  if (status === "ready") return <Badge variant="success">ready</Badge>;
  if (status === "processing") return <Badge variant="warning">processing</Badge>;
  return <Badge variant="destructive">failed</Badge>;
}

function SourceCard({ source }: { source: CitationSource }) {
  return (
    <div className="rounded-lg border bg-background/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <Badge variant="outline">{source.label}</Badge>
        <span className="font-mono text-xs text-muted-foreground">
          {(source.similarity * 100).toFixed(1)}%
        </span>
      </div>
      <h3 className="mt-3 line-clamp-2 text-sm font-medium">{source.documentName}</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        {source.page ? `Page ${source.page}` : source.section ?? "Document section"}
      </p>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{source.excerpt}</p>
    </div>
  );
}

function DocumentSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-24 animate-pulse rounded-lg border bg-secondary/30" />
      ))}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed bg-background/40 p-4 text-sm text-muted-foreground">
      {text}
    </div>
  );
}
