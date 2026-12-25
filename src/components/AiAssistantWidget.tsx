import React, { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, Send, X, Sparkles, Trash2, ArrowUpRight } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api.ts';
import type { AssistantReplyModel } from '../common/models.ts';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  suggestions?: string[];
  quick_links?: Array<{ label: string; to: string }>;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  sender: 'assistant',
  text: 'Hello! I am the EduAdmit AI Admission Assistant. Ask me about program eligibility, category seats, documents, merit scoring, or your application completeness.',
  suggestions: [
    'List all courses, intake & fees',
    'Check eligibility with 88% and 92%',
    'What documents are mandatory?',
    'Check my application completeness',
  ],
  quick_links: [{ label: 'Eligibility & Seat Matrix', to: '/eligibility' }],
};

export function AiAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<AssistantReplyModel>('/api/v1/assistant/ask', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: res.reply,
          suggestions: res.suggestions,
          quick_links: res.quick_links,
        },
      ]);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to reach AI Admission Assistant right now.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'assistant',
          text: msg,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <div className={`no-print fixed bottom-4 right-4 sm:bottom-6 sm:right-6 ${open ? 'z-50' : 'z-20'} flex flex-col items-end gap-3`}>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="w-[calc(100vw-2rem)] sm:w-[390px] max-h-[75vh] glass-panel rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#06171C] via-[#0B2A32] to-[#0F766E] text-white flex items-center justify-between gap-2 shrink-0 border-b border-teal-300/20">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/12 border border-amber-300/35 backdrop-blur-md flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold tracking-tight truncate">AI Admission Assistant</div>
                  <div className="text-[10px] text-teal-200 truncate">Live Eligibility &amp; Cycle Guide</div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setMessages([INITIAL_MESSAGE])}
                  className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
                  title="Reset chat"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
                  aria-label="Close AI Assistant"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'} space-y-1.5`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 whitespace-pre-line leading-relaxed ${
                      m.sender === 'user'
                        ? 'glass-btn-primary rounded-br-sm'
                        : 'glass-pill text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {m.text}
                  </div>

                  {m.quick_links && m.quick_links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-w-[90%]">
                      {m.quick_links.map((lnk) => (
                        <Link
                          key={lnk.to + lnk.label}
                          to={lnk.to}
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10.5px] font-bold hover:bg-teal-100 transition-colors"
                        >
                          {lnk.label} <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {m.suggestions && m.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-w-[95%]">
                      {m.suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => sendQuestion(s)}
                          className="px-2.5 py-1 rounded-full glass-pill text-[10px] font-semibold text-slate-700 hover:text-teal-800 transition-colors text-left"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="glass-pill rounded-2xl px-3.5 py-2 text-[11px] text-slate-500 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600 animate-spin" />
                  Checking live database...
                </div>
              )}
            </div>

            {/* Composer */}
            <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200/80 bg-white/95 flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about cutoffs, seats, docs..."
                className="flex-1 px-3 py-2 rounded-xl glass-input text-xs"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="p-2 rounded-xl glass-btn-primary disabled:opacity-50 transition-transform active:scale-95 shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen((v) => !v)}
        className={`relative inline-flex items-center gap-2 px-4 py-3 rounded-full glass-btn-primary text-xs font-bold shadow-xl ring-1 ring-amber-300/35 ${
          open ? '' : 'pulse-aura'
        }`}
      >
        <Bot className="w-4 h-4 text-amber-300" />
        <span>{open ? 'Close Assistant' : 'AI Assistant'}</span>
      </motion.button>
    </div>
  );
}
