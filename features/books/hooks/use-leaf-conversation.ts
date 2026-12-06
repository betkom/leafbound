import { useEffect, useRef, useState } from "react";
import type { Message } from "../book-app.types";
import { requestJson } from "../client-api";

export function useLeafConversation(ready: boolean) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hi, I’m Leaf. Tell me what you’re in the mood for, or ask whether a particular book is right for you. Your ratings and preferences help me choose.",
    },
  ]);
  const [message, setMessage] = useState("");
  const [thinking, setThinking] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null);
  async function ask(text = message) {
    if (!text.trim() || thinking || !ready) return;
    const history = messages
      .filter((ignoredValue, index) => index > 0)
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));
    setMessages((currentMessages) => [
      ...currentMessages,
      { role: "user", content: text },
    ]);
    setMessage("");
    setThinking(true);
    try {
      const data = await requestJson<{
        answer: string;
        books: string[];
        mode: string;
        notice?: string;
      }>("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          role: "assistant",
          content: data.answer + (data.notice ? `\n\n${data.notice}` : ""),
          books: data.books,
          mode: data.mode,
        },
      ]);
    } catch (caughtError) {
      setMessages((currentMessages) => [
        ...currentMessages,
        { role: "assistant", content: (caughtError as Error).message },
      ]);
    } finally {
      setThinking(false);
    }
  }
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, thinking]);
  return { messages, message, setMessage, thinking, chatEnd, ask };
}
