"use client";

import { useChat } from "@ai-sdk/react";
import {
  getToolName, isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import { useEffect, useState } from "react";

type Cart = {
  restaurant: string | null;
  items: { dishId: string; name: string; qty: number; price: number }[];
  total: number;
};

export default function Home() {
  const [input, setInput] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const { messages, sendMessage, status, error, addToolApprovalResponse } = useChat({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });
  const busy = status === "submitted" || status === "streaming";

  // Count finished tool calls, so the cart refreshes after each one
  const toolsDone = messages
    .flatMap((m) => m.parts)
    .filter((p) => isToolUIPart(p) && p.state === "output-available").length;

  useEffect(() => {
    fetch("/api/cart")
      .then((r) => (r.ok ? r.json() : null))
      .then(setCart)
      .catch(() => setCart(null));
  }, [toolsDone]);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-6 md:flex-row">
      <section className="flex-1">
        <h1 className="mb-4 text-2xl font-bold">Twiggy Genie 🧞</h1>

        <div className="space-y-3">
          {messages.map((m) => (
            <div key={m.id}>
              <b>{m.role === "user" ? "You" : "Genie"}</b>
              {m.parts.map((part, i) => {
                if (part.type === "text")
                  return <p key={i} className="whitespace-pre-wrap">{part.text}</p>;
                if (!isToolUIPart(part)) return null;
                return (
                  <div key={i} className="my-2 rounded border border-gray-400 p-2 text-sm">
                    <details>
                      <summary>🔧 {getToolName(part)}: {part.state}</summary>
                      <pre className="max-h-60 overflow-auto text-xs">
                        {JSON.stringify({ input: part.input, output: part.output }, null, 2)}
                      </pre>
                    </details>
                    {part.state === "approval-requested" && (
                      <div className="mt-2 flex items-center gap-2">
                        Place this order?
                        <button className="rounded bg-green-600 px-3 py-1 text-white"
                          onClick={() => addToolApprovalResponse({ id: part.approval.id, approved: true })}>
                          Yes
                        </button>
                        <button className="rounded bg-red-600 px-3 py-1 text-white"
                          onClick={() => addToolApprovalResponse({ id: part.approval.id, approved: false })}>
                          No
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          {busy && <p className="text-gray-500">Genie is thinking...</p>}
          {error && <p className="text-red-500">Something went wrong. Check the terminal.</p>}
        </div>

        <form className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!input.trim() || busy) return;
            sendMessage({ text: input });
            setInput("");
          }}>
          <input className="flex-1 rounded border border-gray-400 p-2" value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Show me veg pizza under 300" />
          <button className="rounded bg-orange-500 px-4 text-white" disabled={busy}>Send</button>
        </form>
      </section>

      <aside className="h-fit rounded border border-gray-400 p-4 md:w-72">
        <h2 className="font-bold">🛒 Cart</h2>
        {!cart?.items?.length ? (
          <p className="text-gray-500">Empty</p>
        ) : (
          <>
            <p className="text-sm text-gray-500">{cart.restaurant}</p>
            {cart.items.map((d) => (
              <p key={d.dishId}>{d.qty} × {d.name}: ₹{d.price * d.qty}</p>
            ))}
            <p className="mt-2 font-bold">Total: ₹{cart.total}</p>
          </>
        )}
      </aside>
    </main>
  );
}
