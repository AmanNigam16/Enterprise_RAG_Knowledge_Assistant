"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export function Conversation({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [children]);

  return (
    <div ref={ref} className={cn("h-full overflow-y-auto px-5 py-6", className)}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">{children}</div>
    </div>
  );
}
