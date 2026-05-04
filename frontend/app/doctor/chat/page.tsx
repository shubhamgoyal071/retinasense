"use client";
import { useEffect, useRef, useState } from "react";
import { Send, Trash2, Bot, User, Loader2 } from "lucide-react";
import { chatAPI } from "@/lib/api";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";

interface Message { id: number; role: string; content: string; created_at: string; }

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [clearing, setClearing] = useState(false);
  const bottomRef               = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatAPI.history().then(r => setMessages(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput("");
    setLoading(true);

    const tempUser: Message = { id: Date.now(), role: "user", content: text, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, tempUser]);

    try {
      const { data } = await chatAPI.send({ message: text });
      setMessages(prev => [...prev, data]);
    } catch {
      toast.error("EyeBot is unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    setClearing(true);
    try { await chatAPI.clear(); setMessages([]); toast.success("Chat cleared"); }
    catch { toast.error("Failed to clear"); }
    finally { setClearing(false); }
  };

  const QUICK = [
    "What is diabetic retinopathy?",
    "What does Moderate DR mean?",
    "What foods are good for eye health?",
    "When should I see a specialist?",
  ];

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", display: "flex", flexDirection: "column", height: "calc(100vh - 8rem)" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 38, height: 38, background: "#eff6ff", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Bot size={18} color="#2563eb" />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)" }}>EyeBot</div>
            <div style={{ fontSize: 11.5, color: "#16a34a", display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 6, height: 6, background: "#16a34a", borderRadius: "50%", display: "inline-block" }} />
              Online
            </div>
          </div>
        </div>
        {messages.length > 0 && (
          <button onClick={clearHistory} disabled={clearing} style={{
            background: "none", border: "1px solid var(--border)", padding: "6px 12px", borderRadius: 7,
            display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, fontWeight: 500,
            color: "var(--text-secondary)", cursor: "pointer", transition: "all 0.15s",
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "#fecaca"; (e.currentTarget as HTMLElement).style.color = "var(--red)"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLElement).style.color = "var(--text-secondary)"; }}>
            <Trash2 size={13} />
            {clearing ? "Clearing…" : "Clear chat"}
          </button>
        )}
      </div>

      {/* Messages area */}
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16, paddingRight: 4 }}>
        {messages.length === 0 && (
          <div style={{ textAlign: "center", paddingTop: 60 }}>
            <div style={{ width: 56, height: 56, background: "#eff6ff", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
              <Bot size={26} color="#2563eb" />
            </div>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: "var(--text-primary)", margin: "0 0 6px" }}>Ask EyeBot anything</h2>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 24px" }}>Your AI eye health assistant. I can explain DR stages, symptoms, and care tips.</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxWidth: 420, margin: "0 auto" }}>
              {QUICK.map(q => (
                <button key={q} onClick={() => setInput(q)} style={{
                  textAlign: "left", fontSize: 12.5, padding: "10px 12px", borderRadius: 8,
                  background: "white", border: "1px solid var(--border)",
                  color: "var(--text-secondary)", cursor: "pointer",
                  transition: "border-color 0.15s", lineHeight: 1.4,
                }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = "#93c5fd"}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(msg => (
          <div key={msg.id} style={{ display: "flex", gap: 10, flexDirection: msg.role === "user" ? "row-reverse" : "row", alignItems: "flex-start" }}>
            <div style={{
              width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
              background: msg.role === "user" ? "var(--brand)" : "#f1f5f9",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              {msg.role === "user"
                ? <User size={14} color="white" />
                : <Bot size={14} color="#475569" />}
            </div>
            <div style={{
              maxWidth: "78%", padding: "10px 14px", borderRadius: 12,
              background: msg.role === "user" ? "var(--brand)" : "white",
              color: msg.role === "user" ? "white" : "var(--text-primary)",
              border: msg.role === "user" ? "none" : "1px solid var(--border)",
              fontSize: 13.5, lineHeight: 1.6,
              borderTopRightRadius: msg.role === "user" ? 4 : 12,
              borderTopLeftRadius: msg.role === "user" ? 12 : 4,
            }}>
              {msg.role === "user" ? (
                <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
              ) : (
                <ReactMarkdown
                  components={{
                    p: ({ node, ...props }) => <p style={{ margin: "0 0 8px 0" }} {...props} />,
                    strong: ({ node, ...props }) => <strong style={{ fontWeight: 600, color: "var(--text-primary)" }} {...props} />,
                    ul: ({ node, ...props }) => <ul style={{ paddingLeft: 18, margin: "0 0 8px 0" }} {...props} />,
                    ol: ({ node, ...props }) => <ol style={{ paddingLeft: 18, margin: "0 0 8px 0" }} {...props} />,
                    li: ({ node, ...props }) => <li style={{ marginBottom: 3 }} {...props} />,
                  }}
                >
                  {msg.content}
                </ReactMarkdown>
              )}
              <div style={{ fontSize: 11, marginTop: 6, color: msg.role === "user" ? "rgba(255,255,255,0.6)" : "var(--text-muted)" }}>
                {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Bot size={14} color="#475569" />
            </div>
            <div style={{ padding: "10px 14px", borderRadius: 12, borderTopLeftRadius: 4, background: "white", border: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 8 }}>
              <Loader2 size={14} color="#2563eb" style={{ animation: "spin 0.8s linear infinite" }} />
              <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>EyeBot is thinking…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={send} style={{ marginTop: 16, display: "flex", gap: 10, background: "white", border: "1px solid var(--border)", borderRadius: 10, padding: "6px 6px 6px 14px" }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask about DR stages, symptoms, care tips…"
          style={{ flex: 1, border: "none", outline: "none", fontSize: 13.5, color: "var(--text-primary)", background: "transparent" }}
        />
        <button type="submit" disabled={loading || !input.trim()} style={{
          background: loading || !input.trim() ? "#e5e7eb" : "var(--brand)",
          color: "white", border: "none", padding: "9px 14px", borderRadius: 7,
          cursor: loading || !input.trim() ? "not-allowed" : "pointer",
          display: "flex", alignItems: "center", transition: "background 0.15s",
        }}>
          <Send size={15} />
        </button>
      </form>
      <p style={{ fontSize: 11.5, color: "var(--text-muted)", textAlign: "center", marginTop: 8 }}>
        AI-generated content. Not a substitute for professional medical advice.
      </p>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
