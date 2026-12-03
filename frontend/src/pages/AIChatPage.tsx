import { useState, useRef, useEffect, type FormEvent } from "react";
import { MessageSquare, Send } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import api from "../services/api";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function AIChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg: Message = { role: "user", content: input.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const { data } = await api.post("/ai/chat", { question: userMsg.content });
      const aiMsg: Message = { role: "assistant", content: data.answer };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: unknown) {
      const errMsg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "AI chat is unavailable. Check GEMINI_API_KEY configuration.";
      setMessages((prev) => [...prev, { role: "assistant", content: `❌ ${errMsg}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto h-full flex flex-col">
        <div className="mb-4">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-brand-purple" />
            AI Business Assistant
          </h1>
          <p className="text-sm text-slate-400 mt-1">Ask questions about your sales data</p>
        </div>

        <div className="card flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto space-y-4 mb-4">
            {messages.length === 0 && (
              <div className="text-center py-16 text-slate-500 text-sm">
                <MessageSquare className="w-12 h-12 mx-auto mb-3 text-slate-600" />
                <p>Ask me anything about your sales performance, products, or customers.</p>
                <div className="mt-5 space-y-2">
                  {[
                    "Which product generated the highest revenue?",
                    "Why did my sales decline?",
                    "Which region needs improvement?",
                  ].map((q) => (
                    <button
                      key={q}
                      onClick={() => setInput(q)}
                      className="block w-full max-w-sm mx-auto bg-navy-700 hover:bg-navy-600 text-slate-300 text-xs px-3 py-2 rounded-lg transition-colors text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-3 ${
                    m.role === "user"
                      ? "bg-brand-blue text-navy-950"
                      : "bg-navy-700 text-slate-200"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{m.content}</p>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-navy-700 rounded-lg px-4 py-3 text-sm text-slate-400 animate-pulse">
                  Thinking...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              className="input flex-1"
              placeholder="Type your question..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              className="btn-primary px-4 flex items-center gap-2"
              disabled={loading || !input.trim()}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
