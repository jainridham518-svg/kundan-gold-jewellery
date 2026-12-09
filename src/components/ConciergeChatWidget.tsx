import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { apiUrl, mediaUrl } from '../lib/api.ts';
import { BrandMonogramSVG } from '../brand/BrandLogo.tsx';
import { BrandLoader } from './BrandLoader.tsx';
import { BUSINESS_INFO, getWhatsAppUrl } from '../data/businessInfo.ts';
import { Product } from '../types.ts';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  citations?: Array<{ docId: string; title: string; heading: string; snippet: string; score: number }>;
  matchedProducts?: Array<{
    id: string;
    name: string;
    metal: string;
    purity: string;
    weight: string;
    category: string;
    image: string;
  }>;
  engineMode?: string;
  latencyMs?: number;
}

interface ConciergeChatWidgetProps {
  allProducts: Product[];
  onSelectProduct: (product: Product) => void;
}

const SUGGESTED_PROMPTS = [
  "What is today's 22K gold rate?",
  'Showroom timings and Kalyan West address',
  'Suggest gold mangalsutras or rings',
  'Do you offer BIS hallmarking & repair?',
];

export const ConciergeChatWidget: React.FC<ConciergeChatWidgetProps> = ({
  allProducts,
  onSelectProduct,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [expandedCitations, setExpandedCitations] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Namaste. Ask me about Kundan Gold showroom timings, BIS 916 hallmarking, repair services, today’s rates, or specific gold and silver designs.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const sendQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);

    try {
      const res = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to answer right now.');

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: data.answer,
        citations: data.citations || [],
        matchedProducts: data.matchedProducts || [],
        engineMode: data.engineMode,
        latencyMs: data.latencyMs,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const message = controller.signal.aborted
        ? 'The showroom assistant did not reply in time.'
        : err.message || 'Could not reach the showroom assistant.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: `${message} You can call ${BUSINESS_INFO.displayPhone} directly.`,
        },
      ]);
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-40">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Kundan Gold Showroom Assistant"
          className="inline-flex items-center gap-2.5 bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F4] border border-[#B5862A]/50 px-4 py-2.5 rounded-md shadow-lg cursor-pointer transition-colors"
        >
          <MessageSquare className="w-4 h-4 text-[#D4AF61]" />
          <span className="text-xs font-semibold tracking-wide">Showroom Assistant</span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label="Kundan Gold Showroom Assistant"
          className="w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[75vh] bg-[#FFFFFF] border border-[#D4C8B4] rounded-lg shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#1C1917] text-[#FAF8F4] flex items-center justify-between border-b border-[#2E2723]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-sm bg-[#241E1B] border border-[#B5862A]/40 flex items-center justify-center">
                <BrandMonogramSVG className="w-6 h-6" goldColor="#D4AF61" accentColor="#FAF8F4" />
              </div>
              <div>
                <div className="font-heading text-base font-semibold leading-none text-[#FAF8F4]">Kundan Gold Desk</div>
                <div className="text-[10px] text-[#D4C8B4] mt-0.5">
                  On-server Knowledge &amp; Catalogue Assistant
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
              className="p-1.5 rounded-sm text-[#D4C8B4] hover:text-[#FAF8F4] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F4]">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[90%] rounded-md px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.sender === 'user'
                      ? 'bg-[#7D1922] text-[#FAF8F4]'
                      : 'bg-[#FFFFFF] text-[#1C1917] border border-[#E5DDD0]'
                  }`}
                >
                  {m.text}
                </div>

                {/* Matched Live Products */}
                {m.matchedProducts && m.matchedProducts.length > 0 && (
                  <div className="mt-2 w-full space-y-1.5">
                    {m.matchedProducts.map((mp) => (
                      <button
                        key={mp.id}
                        type="button"
                        onClick={() => {
                          const full = allProducts.find((p) => p.id === mp.id);
                          if (full) onSelectProduct(full);
                        }}
                        className="w-full text-left p-2 bg-[#FFFFFF] border border-[#E5DDD0] hover:border-[#B5862A] rounded-md flex items-center gap-2.5 cursor-pointer"
                      >
                        <img
                          src={mediaUrl(mp.image)}
                          alt={`${mp.name} — ${mp.purity} ${mp.metal}`}
                          className="w-10 h-10 rounded-sm object-cover border border-[#E5DDD0] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-[#1C1917] truncate">{mp.name}</div>
                          <div className="text-[10px] text-[#6B635B]">
                            {mp.purity} {mp.metal} &middot; {mp.weight}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Grounded Document Citations */}
                {m.citations && m.citations.length > 0 && (
                  <div className="mt-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCitations((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                      }
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#865F14] cursor-pointer"
                    >
                      <span>Sources ({m.citations.length})</span>
                      {expandedCitations[m.id] ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                    {expandedCitations[m.id] && (
                      <div className="mt-1 space-y-1 bg-[#FFFFFF] border border-[#E5DDD0] rounded-sm p-2 text-[10px] text-[#6B635B]">
                        {m.citations.map((c, idx) => (
                          <div key={idx}>
                            <strong className="text-[#1C1917]">{c.title}</strong> ({c.heading})
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="text-xs text-[#44403C] bg-[#FFFFFF] border border-[#E5DDD0] rounded-md px-3 py-2 inline-block">
                <BrandLoader size="xs" label="Checking the showroom information…" />
              </div>
            )}
          </div>

          {/* Quick Suggested Prompts */}
          {messages.length <= 2 && (
            <div className="px-3 py-2 bg-[#FFFFFF] border-t border-[#E5DDD0] flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  className="text-[10px] font-medium px-2 py-1 bg-[#FAF8F4] hover:bg-[#F3EFE6] border border-[#E5DDD0] rounded-sm text-[#44403C] cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-2.5 bg-[#FFFFFF] border-t border-[#E5DDD0] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about purity, rates, or jewellery..."
              aria-label="Ask Kundan Gold assistant"
              className="flex-1 px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="p-2 bg-[#7D1922] hover:bg-[#5E1118] disabled:bg-[#D4C8B4] text-[#FAF8F4] rounded-md cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
            <a
              href={getWhatsAppUrl('Hello Kundan Gold, I have a question from your website.')}
              target="_blank"
              rel="noopener noreferrer"
              title="Speak to Showroom on WhatsApp"
              aria-label="Speak to Showroom on WhatsApp"
              className="p-2 border border-[#D4C8B4] rounded-md text-[#166534] hover:bg-[#FAF8F4]"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </form>
        </div>
      )}
    </div>
  );
};
