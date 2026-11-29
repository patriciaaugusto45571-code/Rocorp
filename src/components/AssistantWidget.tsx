import React, { useEffect, useState } from 'react';
import { Bot, Crosshair, Loader2, Send, Sparkles, X } from 'lucide-react';

interface AssistantWidgetProps {
  contextSummary: string;
  compact?: boolean;
}

interface AssistantGuideResponse {
  answer: string;
  highlightId?: string;
  highlightLabel?: string;
  steps?: string[];
}

export const AssistantWidget: React.FC<AssistantWidgetProps> = ({
  contextSummary,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [reply, setReply] = useState<AssistantGuideResponse | null>(null);
  const [spotlightRect, setSpotlightRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    label: string;
  } | null>(null);

  const highlightElementById = (targetId: string, label: string) => {
    if (!targetId) return;
    const el = document.querySelector(`[data-assistant-id="${targetId}"]`);
    if (!(el instanceof HTMLElement)) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    const rect = el.getBoundingClientRect();
    setSpotlightRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      label: label || 'Clique aqui!',
    });
  };

  useEffect(() => {
    if (!spotlightRect) return;
    const timer = window.setTimeout(() => setSpotlightRect(null), 6500);
    return () => window.clearTimeout(timer);
  }, [spotlightRect]);

  const scanVisibleControls = (): { id: string; label: string }[] => {
    const nodes = document.querySelectorAll('[data-assistant-id]');
    const list: { id: string; label: string }[] = [];
    nodes.forEach((node) => {
      if (!(node instanceof HTMLElement)) return;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const id = node.getAttribute('data-assistant-id') || '';
      const label =
        node.getAttribute('aria-label') ||
        node.textContent?.trim().slice(0, 60) ||
        id;
      if (id) list.push({ id, label });
    });
    return list;
  };

  const askAssistant = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || loading) return;
    setLoading(true);
    setErrorMsg('');
    setSpotlightRect(null);

    try {
      const visibleControls = scanVisibleControls();
      const res = await fetch('/api/ai/assistant-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          contextSummary,
          visibleControls,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            'Não foi possível consultar a Assistente. Verifique a chave API do Google AI Studio em Settings > Secrets.'
        );
        return;
      }
      const guide = data as AssistantGuideResponse;
      setReply(guide);
      if (guide.highlightId) {
        highlightElementById(guide.highlightId, guide.highlightLabel || 'Clique aqui!');
      }
    } catch {
      setErrorMsg('Erro de conexão com o servidor da Assistente ROCOrp.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askAssistant(question);
  };

  return (
    <>
      <button
        type="button"
        data-assistant-id="btn-assistente-rocorp"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-xl font-semibold border transition-colors whitespace-nowrap shrink-0 ${
          compact
            ? 'px-3 py-2 bg-[#0B101D]/92 hover:bg-[#131C30] border-rose-400/60 text-rose-300 text-xs'
            : 'px-3.5 py-2 bg-[#0F1420] hover:bg-slate-800 border-rose-400/60 text-rose-300 text-xs'
        }`}
      >
        <Bot className="w-4 h-4 text-rose-400" />
        <span>Assistente IA</span>
      </button>

      {open && (
        <div className="fixed top-16 left-3 sm:left-auto sm:right-4 z-[60] w-[340px] sm:w-96 bg-[#0F1420] border border-rose-400/70 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-[#151B2B] border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-rose-400" />
              <div>
                <p className="text-xs font-display font-bold text-white">Assistente ROCOrp (Gemini)</p>
                <p className="text-[10px] text-slate-400">
                  Detecta botões na tela e ajuda em todos os jogos
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar Assistente"
              className="p-1 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 space-y-3 max-h-80 overflow-y-auto text-xs">
            <div className="flex flex-wrap gap-1.5">
              {[
                'Aonde clicar no botão de texto?',
                'Como jogar Faça Seu Filme?',
                'Onde ficam os jogos de Terror e Esportes?',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQuestion(sample);
                    askAssistant(sample);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#07090F] hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 text-left"
                >
                  {sample}
                </button>
              ))}
            </div>

            {loading && (
              <div className="flex items-center gap-2 text-rose-300 py-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analisando controles da tela e consultando Google AI Studio...</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/60 text-rose-200 leading-relaxed">
                {errorMsg}
              </div>
            )}

            {reply && !loading && (
              <div className="p-3 rounded-xl bg-[#07090F] border border-slate-800 space-y-2">
                <p className="text-slate-100 leading-relaxed">{reply.answer}</p>
                {Array.isArray(reply.steps) && reply.steps.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-slate-300 list-disc pl-4">
                    {reply.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                )}
                {reply.highlightId && (
                  <button
                    type="button"
                    onClick={() =>
                      highlightElementById(
                        reply.highlightId!,
                        reply.highlightLabel || 'Clique aqui!'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-400 text-zinc-950 font-bold text-[11px]"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Mostrar na Tela ({reply.highlightLabel || reply.highlightId})</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-2.5 border-t border-slate-800 flex gap-2 bg-[#0B101D]">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Pergunte onde está algo ou como jogar..."
              className="flex-1 px-3 py-2 rounded-lg bg-[#07090F] border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-rose-400"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="Perguntar à Assistente"
              className="px-3 py-2 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 font-bold text-xs inline-flex items-center justify-center"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Live Visual Spotlight Beacon pointing to detected button */}
      {spotlightRect && (
        <div
          className="fixed z-[70] pointer-events-none"
          style={{
            top: Math.max(4, spotlightRect.top - 6),
            left: Math.max(4, spotlightRect.left - 6),
            width: spotlightRect.width + 12,
            height: spotlightRect.height + 12,
          }}
        >
          <div className="w-full h-full rounded-xl border-2 border-rose-400 shadow-[0_0_24px_rgba(248,113,113,0.9)] animate-pulse" />
          <div className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-400 text-zinc-950 font-bold text-[11px] shadow-lg whitespace-nowrap">
            <Crosshair className="w-3 h-3" />
            <span>{spotlightRect.label}</span>
          </div>
        </div>
      )}
    </>
  );
};
