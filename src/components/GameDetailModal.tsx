import React, { useState } from 'react';
import {
  Play,
  ThumbsUp,
  ThumbsDown,
  Heart,
  MessageSquare,
  Send,
  X,
  Users,
  ShieldCheck,
  Coins,
  Server,
  Pencil,
} from 'lucide-react';
import { GameDefinition, GamePassItem, ServerInstance, StudioProjectData, UserAccount } from '../types/rocorp';
import { GameIconArt } from './GameIconArt';
import { SERVERS_DIRECTORY } from '../data/games';

interface GameDetailModalProps {
  game: GameDefinition;
  account: UserAccount;
  selectedServer: ServerInstance;
  onSelectServer: (srv: ServerInstance) => void;
  onPlay: (game: GameDefinition) => void;
  onVote: (gameId: string, type: 'like' | 'dislike') => void;
  onToggleFavorite: (gameId: string) => void;
  onAddComment: (gameId: string, text: string) => void;
  onBuyPass: (pass: GamePassItem) => void;
  onEditInStudio?: (proj: StudioProjectData) => void;
  onClose: () => void;
}

export const GameDetailModal: React.FC<GameDetailModalProps> = ({
  game,
  account,
  selectedServer,
  onSelectServer,
  onPlay,
  onVote,
  onToggleFavorite,
  onAddComment,
  onBuyPass,
  onEditInStudio,
  onClose,
}) => {
  const [commentText, setCommentText] = useState('');

  const totalVotes = Math.max(1, game.likes + game.dislikes);
  const approvalPct = Math.round((game.likes / totalVotes) * 100);
  const isLiked = account.likedGames.includes(game.id);
  const isDisliked = account.dislikedGames.includes(game.id);
  const isFav = account.favoriteGames.includes(game.id);

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentText.trim();
    if (!clean) return;
    onAddComment(game.id, clean);
    setCommentText('');
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#0F1420] border border-slate-800 rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-400">
            <span>{game.creator}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>IRLA {game.irla}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="tabular-nums">{game.activePlayers} jogando agora</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {/* Hero Row */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            <div className="md:col-span-5 aspect-square rounded-xl overflow-hidden border border-slate-800 bg-[#07090F]">
              <GameIconArt game={game} className="w-full h-full" />
            </div>

            <div className="md:col-span-7 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-white text-balance">
                  {game.title}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">{game.description}</p>
                <div className="pt-1 text-xs text-slate-400 space-y-1">
                  <p className="text-slate-200 font-medium">Regra do Mapa:</p>
                  <p>{game.objectiveText}</p>
                </div>
              </div>

              {/* Action Controls: Play + Edit in Studio (if Studio game) + Likes/Dislikes/Favorite */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => onPlay(game)}
                    className="flex-1 py-3.5 px-6 bg-blue-600 hover:bg-blue-500 text-white font-display font-bold text-base rounded-xl flex items-center justify-center gap-2.5 transition-colors"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>Jogar Agora (Modo Direto 3D)</span>
                  </button>

                  {game.studioProject && onEditInStudio && (
                    <button
                      type="button"
                      onClick={() => onEditInStudio(game.studioProject!)}
                      className="py-3.5 px-4 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-300 font-semibold text-xs rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Editar no Studio</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onVote(game.id, 'like')}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        isLiked
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                          : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      <ThumbsUp className="w-4 h-4" />
                      <span className="tabular-nums">{game.likes.toLocaleString('pt-BR')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onVote(game.id, 'dislike')}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        isDisliked
                          ? 'bg-red-600/20 border-red-500 text-red-300'
                          : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      <ThumbsDown className="w-4 h-4" />
                      <span className="tabular-nums">{game.dislikes.toLocaleString('pt-BR')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(game.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        isFav
                          ? 'bg-rose-600/20 border-rose-500 text-rose-300'
                          : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      <span>{isFav ? 'Favoritado' : 'Favoritar'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-400 tabular-nums">
                    <span>Aprovação {approvalPct}%</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {game.activePlayers} ativos
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Server Picker */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Server className="w-4 h-4 text-blue-400" />
              <span>Servidores Disponíveis</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {SERVERS_DIRECTORY.map((srv) => (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => onSelectServer(srv)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    selectedServer.id === srv.id
                      ? 'bg-blue-600/15 border-blue-500 text-white'
                      : 'bg-[#07090F] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{srv.name}</p>
                  <p className="text-xs text-slate-400 tabular-nums mt-1">
                    {srv.region} · {srv.players}/{srv.maxPlayers} · {srv.pingMs} ms
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Game Passes (if any for this game) */}
          {game.passes.length > 0 && (
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>Passes do Jogo</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {game.passes.map((pass) => {
                  const owned = account.ownedPasses.includes(pass.id);
                  return (
                    <div
                      key={pass.id}
                      className="p-4 rounded-xl bg-[#07090F] border border-slate-800 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-white">{pass.name}</p>
                        <p className="text-xs text-slate-400">{pass.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={owned || account.roCoins < pass.price}
                        onClick={() => onBuyPass(pass)}
                        className={`shrink-0 px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          owned
                            ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                            : account.roCoins >= pass.price
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>{owned ? 'Adquirido' : `${pass.price} RoCoins`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Comments Section */}
          <div className="pt-4 border-t border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <MessageSquare className="w-4 h-4 text-blue-400" />
                <span>Comentários da Comunidade ({game.comments.length})</span>
              </div>
            </div>

            <form onSubmit={handleSubmitComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Escreva um comentário sobre o mapa e a jogabilidade..."
                className="flex-1 px-3.5 py-2.5 bg-[#07090F] border border-slate-800 focus:border-blue-500 rounded-xl text-sm text-white outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Publicar</span>
              </button>
            </form>

            {game.comments.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                Nenhum comentário ainda. Seja o primeiro jogador a avaliar este mapa.
              </p>
            ) : (
              <div className="space-y-2.5">
                {game.comments.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-xl bg-[#07090F] border border-slate-800/80 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="font-semibold text-slate-200">{c.author}</span>
                      <span>{c.createdAt}</span>
                    </div>
                    <p className="text-sm text-slate-300">{c.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
