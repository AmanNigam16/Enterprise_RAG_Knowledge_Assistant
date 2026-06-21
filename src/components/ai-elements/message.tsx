"use client";

import type { UIMessage } from "ai";
import { Streamdown } from "streamdown";
import { cn } from "@/lib/utils";

export function MessageResponse({ children }: { children: string }) {
  return (
    <div className="prose prose-invert max-w-none text-sm leading-6 prose-p:my-2 prose-li:my-1 prose-strong:text-foreground prose-code:text-emerald-200">
      <Streamdown>{children}</Streamdown>
    </div>
  );
}

export function Message({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";
  const text = message.parts
    .map((part) => {
      if (part.type === "text") return part.text;
      return "";
    })
    .join("");

  return (
    <article className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[88%] rounded-lg border px-4 py-3 shadow-sm",
          isUser
            ? "border-primary/30 bg-primary text-primary-foreground"
            : "border-border bg-card text-card-foreground",
        )}
      >
        <div className="mb-1 text-xs font-medium uppercase tracking-wide opacity-70">
          {isUser ? "You" : "Assistant"}
        </div>
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm leading-6">{text}</p>
        ) : (
          <MessageResponse>{text}</MessageResponse>
        )}
      </div>
    </article>
  );
}
