"use client";

import { useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const API_BASE = process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:8000";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export default function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "m1",
      role: "assistant",
      content: "Hi! Upload a PDF and ask me anything about it.",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Markdown rendering with bold/italics/links/lists/code blocks
  const mdComponents: Components = {
    p: ({ children }) => (
      <p className="whitespace-pre-wrap break-words leading-relaxed">{children}</p>
    ),
    a: ({ children, href }) => (
      <a
        href={href as string}
        target="_blank"
        rel="noreferrer"
        className="underline text-blue-600 dark:text-blue-400"
      >
        {children}
      </a>
    ),
    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
    code: ({ children, className }) => {
      const text = Array.isArray(children) ? children.join("") : String(children ?? "");
      const isBlock = /\n/.test(text);
      return isBlock ? (
        <pre className="my-2 w-full max-w-full overflow-x-auto rounded-md bg-zinc-900 text-zinc-100 p-3 text-sm dark:bg-zinc-800">
          <code className={className}>{children}</code>
        </pre>
      ) : (
        <code className="rounded bg-zinc-200 px-1 py-0.5 text-[0.85em] dark:bg-zinc-800">
          {children}
        </code>
      );
    },
  };

  const Markdown = ({ content }: { content: string }) => (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
      {content}
    </ReactMarkdown>
  );

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (isLoading) return;
    const newMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, newMsg]);
    setInput("");
    setIsLoading(true);
    const thinkingId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev,
      { id: thinkingId, role: "assistant", content: "Thinking…" },
    ]);

    try {
      const url = `${API_BASE}/chat?query=${encodeURIComponent(trimmed)}`;
      const resp = await fetch(url);
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Backend error ${resp.status}: ${text}`);
      }
      const data = await resp.json();
      const answer = data?.data ?? data?.answer ?? "No answer";
      setMessages((prev) =>
        prev.map((m) => (m.id === thinkingId ? { ...m, content: answer } : m))
      );
    } catch (err: any) {
      const message = err?.message || "Unexpected error";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === thinkingId ? { ...m, content: `Error: ${message}` } : m
        )
      );
    } finally {
      setIsLoading(false);
      listRef.current?.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex h-full w-full flex-col min-h-0">
      <div
        ref={listRef}
        className="flex-1 min-h-0 overflow-y-auto rounded-md border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-black custom-scrollbar"
      >
        <div className="flex flex-col gap-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={
                m.role === "user"
                  ? "ml-auto max-w-[80%] rounded-2xl bg-black px-4 py-2 text-sm text-white leading-relaxed shadow-sm dark:bg-zinc-200 dark:text-black"
                  : "mr-auto max-w-[80%] rounded-2xl bg-zinc-100 px-4 py-2 text-sm text-zinc-900 leading-relaxed shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
              }
            >
              <Markdown content={m.content} />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Type your question…"
          className="flex-1 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none placeholder:text-zinc-400 focus:ring-2 focus:ring-black dark:border-zinc-800 dark:bg-black dark:text-zinc-100 dark:focus:ring-zinc-200"
        />
        <button
          type="button"
          onClick={sendMessage}
          className="rounded-md bg-black px-4 py-2 text-sm text-white transition hover:bg-zinc-800 dark:bg-zinc-200 dark:text-black dark:hover:bg-zinc-300"
        >
          {isLoading ? "Thinking…" : "Send"}
        </button>
      </div>
    </div>
  );
}