import React, { useState } from 'react';
import {
  ArrowDown,
  Plus,
  Trash2,
  Trophy,
  X,
  Zap,
  MessageSquare,
  Coins,
  Volume2,
  Moon,
  CloudRain,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  StudioScriptAction,
  StudioScriptBranch,
  StudioScriptRule,
  StudioScriptVariable,
} from '../types/rocorp';

interface StudioScriptEditorProps {
  rules: StudioScriptRule[];
  onChangeRules: (next: StudioScriptRule[]) => void;
  onClose: () => void;
}

const VARIABLE_OPTIONS: { id: StudioScriptVariable; label: string }[] = [
  { id: 'pontos', label: 'pontos' },
  { id: 'moedas', label: 'moedas' },
  { id: 'objetos', label: 'objetos' },
  { id: 'tempo', label: 'tempo (s)' },
];

const ACTION_OPTIONS: { id: StudioScriptAction; label: string; defaultVal: string }[] = [
  { id: 'win', label: 'Finalizar Jogo (Vitória)', defaultVal: 'Você venceu o jogo!' },
  { id: 'lose', label: 'Finalizar Jogo (Derrota)', defaultVal: 'Fim de jogo!' },
  { id: 'reward_coins', label: 'Dar RoCoins (+)', defaultVal: '25' },
  { id: 'chat_message', label: 'Enviar Mensagem no Chat', defaultVal: 'Objetivo alcançado!' },
  { id: 'play_sound', label: 'Tocar Efeito Sonoro', defaultVal: 'vitoria' },
  { id: 'set_night', label: 'Mudar Clima para Noite', defaultVal: 'night' },
  { id: 'set_rain', label: 'Ativar Chuva no Mapa', defaultVal: 'rain' },
];

const NODE_TEMPLATES: {
  title: string;
  desc: string;
  rule: Omit<StudioScriptRule, 'id'>;
}[] = [
  {
    title: 'Vitória por Pontos',
    desc: 'Vence o jogo quando pontos forem maiores que o limite.',
    rule: {
      name: 'Vitória por Pontuação',
      repeat: true,
      variable: 'pontos',
      compareValue: 5,
      activeBranch: 'Maior',
      action: 'win',
      actionValue: 'Parabéns! Você venceu!',
    },
  },
  {
    title: 'Recompensa de Moedas',
    desc: 'Entrega RoCoins ao atingir quantidade de objetos.',
    rule: {
      name: 'Bônus de Coleta',
      repeat: false,
      variable: 'objetos',
      compareValue: 3,
      activeBranch: 'Igual',
      action: 'reward_coins',
      actionValue: '30',
    },
  },
  {
    title: 'Evento de Chuva por Tempo',
    desc: 'Ativa chuva automática após X segundos de jogo.',
    rule: {
      name: 'Chuva Temporizada',
      repeat: false,
      variable: 'tempo',
      compareValue: 20,
      activeBranch: 'Maior',
      action: 'set_rain',
      actionValue: 'rain',
    },
  },
  {
    title: 'Aviso no Chat Automático',
    desc: 'Publica mensagem no chat ao atingir condição.',
    rule: {
      name: 'Anúncio de Chat',
      repeat: false,
      variable: 'pontos',
      compareValue: 1,
      activeBranch: 'Igual',
      action: 'chat_message',
      actionValue: 'Você pegou o primeiro item do mapa!',
    },
  },
];

export const StudioScriptEditor: React.FC<StudioScriptEditorProps> = ({
  rules,
  onChangeRules,
  onClose,
}) => {
  const [selectedRuleId, setSelectedRuleId] = useState<string>(rules[0]?.id ?? '');
  const [showVars, setShowVars] = useState(true);
  const [showNodeList, setShowNodeList] = useState(true);

  const activeRule = rules.find((r) => r.id === selectedRuleId) ?? rules[0] ?? null;

  const updateRule = (id: string, patch: Partial<StudioScriptRule>) => {
    onChangeRules(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addTemplate = (tpl: (typeof NODE_TEMPLATES)[number]) => {
    const next: StudioScriptRule = {
      ...tpl.rule,
      id: `rule-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    };
    onChangeRules([...rules, next]);
    setSelectedRuleId(next.id);
  };

  const removeRule = (id: string) => {
    const next = rules.filter((r) => r.id !== id);
    onChangeRules(next);
    if (selectedRuleId === id) {
      setSelectedRuleId(next[0]?.id ?? '');
    }
  };

  const renderActionIcon = (action: StudioScriptAction) => {
    switch (action) {
      case 'win':
      case 'lose':
        return <Trophy className="w-4 h-4 text-white" />;
      case 'reward_coins':
        return <Coins className="w-4 h-4 text-white" />;
      case 'chat_message':
        return <MessageSquare className="w-4 h-4 text-white" />;
      case 'play_sound':
        return <Volume2 className="w-4 h-4 text-white" />;
      case 'set_night':
        return <Moon className="w-4 h-4 text-white" />;
      case 'set_rain':
        return <CloudRain className="w-4 h-4 text-white" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080A0F] flex flex-col select-none"
      style={{
        backgroundImage: 'radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
        backgroundSize: '22px 22px',
      }}
    >
      {/* Top Graph Header */}
      <header className="h-14 px-4 sm:px-6 border-b border-slate-800/90 bg-[#0B0E16]/95 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 overflow-x-auto">
          <span className="text-sm font-display font-bold text-white whitespace-nowrap">
            Grafo de Lógica · Rocorp Studio
          </span>
          <div className="flex items-center gap-1.5">
            {rules.map((r, idx) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRuleId(r.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeRule?.id === r.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {idx + 1}. {r.name}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar editor de lógica"
          className="w-8 h-8 rounded-full bg-white text-slate-950 hover:bg-slate-200 flex items-center justify-center shrink-0 transition-colors"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
        </button>
      </header>

      {/* Main Graph Workspace */}
      <div className="relative flex-1 flex overflow-hidden">
        {/* Left Edge Tab: Variáveis */}
        <div className="flex items-center z-10">
          {showVars && (
            <aside className="w-56 h-full bg-[#111520]/95 border-r border-slate-800 p-4 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-display font-bold uppercase tracking-wider text-slate-300">
                  Variáveis do Jogo
                </h3>
                <button
                  type="button"
                  onClick={() => setShowVars(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2">
                {VARIABLE_OPTIONS.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 rounded-xl bg-[#07090F] border border-slate-800 flex items-center justify-between text-xs"
                  >
                    <span className="font-mono text-blue-400">Self.{v.id}</span>
                    <span className="text-slate-500">Número</span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                As variáveis são atualizadas automaticamente durante a partida no mapa publicado.
              </p>
            </aside>
          )}

          {!showVars && (
            <button
              type="button"
              onClick={() => setShowVars(true)}
              className="py-6 px-2 bg-[#1E2430] border border-l-0 border-slate-700 rounded-r-xl text-xs font-semibold text-slate-200 hover:text-white [writing-mode:vertical-rl] rotate-180"
            >
              Variáveis
            </button>
          )}
        </div>

        {/* Center Visual Node Graph Canvas */}
        <main className="flex-1 overflow-y-auto p-6 sm:p-10 flex flex-col items-center justify-center">
          {!activeRule ? (
            <div className="text-center space-y-3 bg-[#111520] border border-slate-800 rounded-2xl p-6 max-w-sm">
              <p className="text-sm font-semibold text-white">Nenhuma regra de script ativa</p>
              <p className="text-xs text-slate-400">
                Adicione um bloco na Lista de Nós à direita para criar lógica visual no seu jogo.
              </p>
            </div>
          ) : (
            <div className="w-full max-w-2xl flex flex-col items-center space-y-2">
              {/* Rule Name & Delete */}
              <div className="flex items-center gap-2 mb-3">
                <input
                  type="text"
                  value={activeRule.name}
                  onChange={(e) => updateRule(activeRule.id, { name: e.target.value })}
                  className="px-3 py-1 bg-[#141923] border border-slate-700 rounded-lg text-xs font-semibold text-white text-center outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => removeRule(activeRule.id)}
                  title="Remover regra"
                  className="p-1.5 rounded-lg bg-[#141923] border border-slate-700 text-slate-400 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 1. RED EXECUTE NODE */}
              <div className="w-56 rounded-2xl overflow-hidden border border-red-500/40 bg-[#1B1F27] shadow-lg">
                <div className="px-4 py-2 bg-[#D9383A] text-white text-xs font-bold text-center flex items-center justify-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Executar</span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between text-xs text-slate-200">
                  <span>Repetir</span>
                  <button
                    type="button"
                    onClick={() => updateRule(activeRule.id, { repeat: !activeRule.repeat })}
                    className={`w-10 h-5 rounded-full transition-colors p-0.5 flex items-center ${
                      activeRule.repeat ? 'bg-emerald-500 justify-end' : 'bg-slate-600 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white block" />
                  </button>
                </div>
              </div>

              {/* Arrow */}
              <div className="flex flex-col items-center text-slate-300">
                <div className="w-0.5 h-5 bg-slate-300" />
                <ArrowDown className="w-4 h-4 -mt-1.5" />
              </div>

              {/* 2. BLUE COMPARE NODE */}
              <div className="rounded-2xl border border-blue-500/40 bg-[#1B1F27] flex items-stretch overflow-hidden shadow-lg">
                <div className="w-9 bg-[#2563EB] flex items-center justify-center text-white font-mono text-xs font-bold">
                  =
                </div>
                <div className="px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-200">
                  <span>Comparar</span>
                  <select
                    value={activeRule.variable}
                    onChange={(e) =>
                      updateRule(activeRule.id, {
                        variable: e.target.value as StudioScriptVariable,
                      })
                    }
                    className="px-2 py-1 rounded-md bg-[#0D1117] border border-slate-700 text-blue-300 font-semibold outline-none"
                  >
                    {VARIABLE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>
                        Self.{v.id}
                      </option>
                    ))}
                  </select>
                  <span>com</span>
                  <input
                    type="number"
                    value={activeRule.compareValue}
                    onChange={(e) =>
                      updateRule(activeRule.id, {
                        compareValue: Number(e.target.value) || 0,
                      })
                    }
                    className="w-20 px-2 py-1 rounded-md bg-[#0D1117] border border-slate-700 text-white font-mono text-center outline-none"
                  />
                </div>
              </div>

              {/* 3-Way Branch Connectors */}
              <div className="w-full max-w-lg flex flex-col items-center">
                <div className="w-0.5 h-4 bg-slate-300" />
                <div className="w-2/3 h-0.5 bg-slate-300" />
                <div className="w-2/3 flex justify-between">
                  <ArrowDown className="w-4 h-4 text-slate-300 -ml-2" />
                  <ArrowDown className="w-4 h-4 text-slate-300" />
                  <ArrowDown className="w-4 h-4 text-slate-300 -mr-2" />
                </div>
              </div>

              {/* 3. PURPLE BRANCH NODES: Menor / Igual / Maior */}
              <div className="w-full max-w-lg grid grid-cols-3 gap-3">
                {(['Menor', 'Igual', 'Maior'] as StudioScriptBranch[]).map((branch) => {
                  const selected = activeRule.activeBranch === branch;
                  return (
                    <div key={branch} className="flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => updateRule(activeRule.id, { activeBranch: branch })}
                        className={`w-full rounded-xl border flex items-stretch overflow-hidden transition-all ${
                          selected
                            ? 'border-emerald-400 bg-[#232936] ring-2 ring-emerald-500/40'
                            : 'border-slate-700 bg-[#1B1F27] opacity-70 hover:opacity-100'
                        }`}
                      >
                        <div className="w-5 bg-[#9333EA] shrink-0" />
                        <div className="flex-1 py-2 text-xs font-semibold text-white text-center">
                          {branch}
                        </div>
                      </button>

                      {/* Active Flow Line to Green Action Node */}
                      <div className="h-6 flex flex-col items-center justify-center">
                        {selected && (
                          <>
                            <div className="w-0.5 h-4 bg-emerald-400" />
                            <ArrowDown className="w-4 h-4 text-emerald-400 -mt-1.5" />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 4. GREEN ACTION NODE */}
              <div className="rounded-2xl border border-emerald-500/50 bg-[#1B1F27] flex items-stretch overflow-hidden shadow-lg max-w-xl w-full">
                <div className="w-10 bg-[#10B981] flex items-center justify-center shrink-0">
                  {renderActionIcon(activeRule.action)}
                </div>
                <div className="flex-1 p-3 flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                  <select
                    value={activeRule.action}
                    onChange={(e) => {
                      const nextAct = e.target.value as StudioScriptAction;
                      const found = ACTION_OPTIONS.find((a) => a.id === nextAct);
                      updateRule(activeRule.id, {
                        action: nextAct,
                        actionValue: found?.defaultVal ?? '',
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0D1117] border border-slate-700 text-emerald-300 font-semibold outline-none"
                  >
                    {ACTION_OPTIONS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>

                  {(activeRule.action === 'reward_coins' ||
                    activeRule.action === 'chat_message' ||
                    activeRule.action === 'win' ||
                    activeRule.action === 'lose') && (
                    <input
                      type={activeRule.action === 'reward_coins' ? 'number' : 'text'}
                      value={activeRule.actionValue}
                      onChange={(e) => updateRule(activeRule.id, { actionValue: e.target.value })}
                      placeholder={
                        activeRule.action === 'reward_coins' ? 'Quantidade' : 'Mensagem...'
                      }
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0D1117] border border-slate-700 text-white outline-none focus:border-emerald-500"
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Right Edge Tab: Lista de Nós */}
        <div className="flex items-center z-10">
          {!showNodeList && (
            <button
              type="button"
              onClick={() => setShowNodeList(true)}
              className="py-6 px-2 bg-[#1E2430] border border-r-0 border-slate-700 rounded-l-xl text-xs font-semibold text-slate-200 hover:text-white [writing-mode:vertical-rl]"
            >
              Lista de Nós
            </button>
          )}

          {showNodeList && (
            <aside className="w-64 h-full bg-[#111520]/95 border-l border-slate-800 p-4 space-y-3 overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-display font-bold uppercase tracking-wider text-slate-300">
                  Lista de Nós
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNodeList(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Clique em um modelo para adicionar uma nova lógica visual ao mapa:
              </p>
              <div className="space-y-2">
                {NODE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.title}
                    type="button"
                    onClick={() => addTemplate(tpl)}
                    className="w-full p-3 rounded-xl bg-[#07090F] hover:bg-slate-800/80 border border-slate-800 text-left space-y-1 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span>{tpl.title}</span>
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{tpl.desc}</p>
                  </button>
                ))}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};
