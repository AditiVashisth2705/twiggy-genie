"use client";

import { useChat } from "@ai-sdk/react";
import {
  getToolName, isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import { useEffect, useRef, useState } from "react";

type Cart = {
  restaurant: string | null;
  items: { dishId: string; name: string; qty: number; price: number }[];
  total: number;
};

function Chat({ onLogout }: { onLogout: () => void }) {
  const [input, setInput] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const { messages, sendMessage, status, error, addToolApprovalResponse } = useChat({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });
  const busy = status === "submitted" || status === "streaming";

  // Voice uses the browser's own speech features, so no API key is needed
  const [speak, setSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const mic = useRef<any>(null);
  const [Recognition] = useState<any>(() =>
    typeof window === "undefined" ? null
      : (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null);

  function toggleMic() {
    if (listening) return mic.current?.stop();
    window.speechSynthesis?.cancel();
    const r = new Recognition();
    r.lang = "en-IN";
    r.onresult = (e: any) => setInput(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    mic.current = r;
    setListening(true);
    r.start();
  }

  // Read Genie's reply aloud once it is complete
  useEffect(() => {
    const last = messages.at(-1);
    if (!speak || status !== "ready" || last?.role !== "assistant") return;
    let text = last.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ");
    if (last.parts.some((p) => isToolUIPart(p) && p.state === "approval-requested"))
      text += " Please press Yes or No to confirm your order.";
    window.speechSynthesis?.cancel();
    window.speechSynthesis?.speak(new SpeechSynthesisUtterance(text.replace(/[*#_`]/g, "")));
  }, [messages, status, speak]);

  // Stop the microphone and the voice on log out
  useEffect(() => () => {
    mic.current?.abort();
    window.speechSynthesis?.cancel();
  }, []);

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
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Twiggy Genie 🧞</h1>
          <div className="flex gap-2">
            <button className="rounded border border-gray-400 px-3 py-1 text-sm" aria-pressed={speak}
              onClick={() => { window.speechSynthesis?.cancel(); setSpeak(!speak); }}>
              {speak ? "🔊 Voice on" : "🔇 Voice off"}
            </button>
            <button className="rounded border border-gray-400 px-3 py-1 text-sm" onClick={onLogout}>
              Log out
            </button>
          </div>
        </div>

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
          {Recognition && (
            <button type="button" aria-label="Speak your order" onClick={toggleMic}
              className={`rounded border border-gray-400 px-3 ${listening ? "bg-red-500 text-white" : ""}`}>
              {listening ? "■" : "🎤"}
            </button>
          )}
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

const field = "w-full rounded border border-gray-400 bg-transparent p-2";

function Login({ onDone }: { onDone: () => void }) {
  const [signup, setSignup] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", diet: "veg", city: "Pune" });
  const [allergens, setAllergens] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(action: "login" | "signup" | "demo") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...form, allergens }),
      });
      const data = await res.json();
      if (res.ok) return onDone();
      setError(data.error);
    } catch {
      setError("Server is waking up. Try again in a minute.");
    }
    setBusy(false);
  }

  const set = (key: keyof typeof form) =>
    (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-4 text-2xl font-bold">Twiggy Genie 🧞</h1>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send(signup ? "signup" : "login"); }}>
        <input className={field} type="email" required placeholder="Email"
          value={form.email} onChange={set("email")} />
        <input className={field} type="password" required minLength={8} placeholder="Password (8+ characters)"
          value={form.password} onChange={set("password")} />

        {signup && <p className="text-sm text-gray-500">Your food preferences</p>}
        <div className="flex gap-2">
          <select aria-label="Diet" className={field} value={form.diet} onChange={set("diet")}>
            {["veg", "jain", "eggetarian", "nonveg"].map((d) => <option key={d}>{d}</option>)}
          </select>
          <select aria-label="City" className={field} value={form.city} onChange={set("city")}>
            {["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          Allergies:
          {["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"].map((a) => (
            <label key={a} className="flex items-center gap-1">
              <input type="checkbox" checked={allergens.includes(a)}
                onChange={() => setAllergens(allergens.includes(a) ? allergens.filter((x) => x !== a) : [...allergens, a])} />
              {a.replace("_", " ")}
            </label>
          ))}
        </div>

        {error && <p className="text-red-500">{error}</p>}
        <button className="w-full rounded bg-orange-500 p-2 text-white" disabled={busy}>
          {busy ? "Please wait..." : signup ? "Sign up" : "Log in"}
        </button>
      </form>

      <button className="mt-3 w-full rounded border border-gray-400 p-2" disabled={busy}
        onClick={() => send("demo")}>
        Try demo (no signup)
      </button>
      <p className="mt-1 text-center text-xs text-gray-500">
        Sign up and demo use the diet, city and allergies selected above.
      </p>
      <button className="mt-3 w-full text-sm underline" onClick={() => { setSignup(!signup); setError(""); }}>
        {signup ? "I already have an account" : "Create a new account"}
      </button>
    </main>
  );
}

export default function Home() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d) => setLoggedIn(!!d.user))
      .catch(() => setLoggedIn(false));
  }, []);

  if (loggedIn === null) return <p className="p-6 text-gray-500">Loading...</p>;
  if (!loggedIn) return <Login onDone={() => setLoggedIn(true)} />;
  return (
    <Chat onLogout={async () => {
      await fetch("/api/auth", { method: "DELETE" });
      setLoggedIn(false);
    }} />
  );
}
