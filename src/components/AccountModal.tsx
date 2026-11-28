import React, { useState } from 'react';
import { X, UserPlus, LogIn } from 'lucide-react';
import { Gender, UserAccount } from '../types/rocorp';
import { DEFAULT_AVATAR, INITIAL_FRIENDS } from '../data/games';

interface AccountModalProps {
  currentAccount: UserAccount | null;
  onSaveAccount: (account: UserAccount) => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  currentAccount,
  onSaveAccount,
  onClose,
}) => {
  const [mode, setMode] = useState<'create' | 'login'>(currentAccount ? 'login' : 'create');
  const [username, setUsername] = useState(currentAccount?.username ?? '');
  const [password, setPassword] = useState('');
  const [birthDate, setBirthDate] = useState(currentAccount?.birthDate ?? '2008-05-14');
  const [gender, setGender] = useState<Gender>(currentAccount?.gender ?? 'Masculino');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanUser = username.trim();
    if (cleanUser.length < 3) {
      setError('O nome de usuário deve ter pelo menos 3 caracteres.');
      return;
    }
    if (password.length < 4) {
      setError('A senha deve ter pelo menos 4 caracteres.');
      return;
    }

    // Check saved accounts in localStorage
    const rawStore = localStorage.getItem('rocorp_accounts_v1');
    const store: Record<string, UserAccount> = rawStore ? JSON.parse(rawStore) : {};

    if (mode === 'login') {
      const existing = store[cleanUser.toLowerCase()];
      if (!existing) {
        setError('Conta não encontrada. Crie uma conta nova na aba ao lado.');
        return;
      }
      if (existing.password !== password) {
        setError('Senha incorreta.');
        return;
      }
      onSaveAccount(existing);
      onClose();
      return;
    }

    // Create account
    const newAccount: UserAccount = {
      username: cleanUser,
      password,
      birthDate,
      gender,
      roCoins: 200,
      avatar: {
        ...DEFAULT_AVATAR,
        gender,
        hairStyle: gender === 'Feminino' ? 'longo' : 'curto',
      },
      ownedPasses: [],
      likedGames: [],
      dislikedGames: [],
      favoriteGames: ['mercado-suico', 'ro2016'],
      friends: INITIAL_FRIENDS,
      managerUnlockedInMarket: false,
    };

    store[cleanUser.toLowerCase()] = newAccount;
    localStorage.setItem('rocorp_accounts_v1', JSON.stringify(store));
    onSaveAccount(newAccount);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0F1420] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-display font-bold text-white">Conta ROCOrp</h2>
            <p className="text-xs text-slate-400">Entre ou crie sua identidade 3D na plataforma</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#07090F] rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setError('');
            }}
            className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              mode === 'create' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            Criar Conta
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <LogIn className="w-4 h-4" />
            Entrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Nome de usuário</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ex: JogadorSuico"
              className="w-full px-3.5 py-2.5 bg-[#07090F] border border-slate-800 focus:border-blue-500 rounded-lg text-sm text-white outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 4 caracteres"
              className="w-full px-3.5 py-2.5 bg-[#07090F] border border-slate-800 focus:border-blue-500 rounded-lg text-sm text-white outline-none"
            />
          </div>

          {mode === 'create' && (
            <>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Data de nascimento</label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#07090F] border border-slate-800 focus:border-blue-500 rounded-lg text-sm text-white outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Gênero do Avatar 3D</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Masculino', 'Feminino'] as Gender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                        gender === g
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#07090F] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            {mode === 'create' ? 'Criar Conta e Ganhar 200 RoCoins' : 'Entrar na Conta'}
          </button>
        </form>
      </div>
    </div>
  );
};
