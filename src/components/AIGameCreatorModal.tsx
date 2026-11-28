import React, { useState } from 'react';
import { Sparkles, X, Loader2 } from 'lucide-react';
import { GameDefinition, IRLARating, MapBiome, GameRuleType, TimeOfDay } from '../types/rocorp';

interface AIGameCreatorModalProps {
  creatorName: string;
  onCreated: (newGame: GameDefinition) => void;
  onClose: () => void;
}

export const AIGameCreatorModal: React.FC<AIGameCreatorModalProps> = ({
  creatorName,
  onCreated,
  onClose,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (prompt.trim().length < 4) {
      setError('Descreva o tipo de mapa 3D e regra que você quer criar.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/ai/generate-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.game) {
        throw new Error(data.error || 'Falha ao gerar jogo com Gemini AI.');
      }

      const g = data.game;
      const newGame: GameDefinition = {
        id: `ai-game-${Date.now()}`,
        title: g.title || 'Mundo Low-Poly IA',
        creator: creatorName,
        description: g.description || prompt.trim(),
        irla: (['6+', '8+', '10+', '12+', '14+', '16+', '18+'].includes(g.irla) ? g.irla : '8+') as IRLARating,
        biome: (g.biome || 'nordic_village') as MapBiome,
        ruleType: (g.ruleType || 'collect') as GameRuleType,
        iconPreset: {
          primaryHex: g.accentHex || '#2563EB',
          secondaryHex: g.secondaryHex || '#0F172A',
          motif: 'village',
        },
        likes: 1,
        dislikes: 0,
        activePlayers: 12,
        defaultTime: (['day', 'night', 'dawn'].includes(g.defaultTime) ? g.defaultTime : 'day') as TimeOfDay,
        defaultRain: Boolean(g.defaultRain),
        defaultSkyboxUrl: '',
        defaultMusicTrack: 'nordic_ambient',
        objectiveText: g.objectiveText || 'Explore o mapa e complete os objetivos principais',
        targetCount: Number(g.targetCount) || 6,
        passes: [],
        comments: [],
        isAIGenerated: true,
      };

      onCreated(newGame);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao conectar com a IA.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#0F1420] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-display font-bold text-white">Gerar Novo Jogo Low-Poly com IA</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          Descreva o cenário, clima, regra e desafio. A IA do ROCOrp cria o mapa 3D low-poly completo, classifica na tabela IRLA e adiciona ao catálogo para você jogar imediatamente.
        </p>

        <form onSubmit={handleGenerate} className="space-y-4">
          <textarea
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex: Um vilarejo sueco à beira do mar durante a madrugada chuvosa onde preciso resgatar faróis apagados."
            className="w-full px-3.5 py-2.5 bg-[#07090F] border border-slate-800 focus:border-blue-500 rounded-xl text-sm text-white outline-none resize-none"
          />

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? 'Gerando Mundo 3D...' : 'Criar Jogo no ROCOrp'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
