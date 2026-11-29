import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'rocorp-server' });
  });

  // AI-powered in-game multiplayer chat replies from NPC/room bots aware of player actions & 53+ languages
  app.post('/api/ai/chat-reply', async (req, res) => {
    try {
      const {
        gameTitle,
        biome,
        playerMessage,
        roomPlayers,
        senderName,
        languageName,
        serverCountry,
        playerActivity,
      } = req.body as {
        gameTitle?: string;
        biome?: string;
        playerMessage?: string;
        roomPlayers?: string[];
        senderName?: string;
        languageName?: string;
        serverCountry?: string;
        playerActivity?: string;
      };

      if (!playerMessage || typeof playerMessage !== 'string') {
        res.status(400).json({ error: 'Mensagem inválida.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'GEMINI_API_KEY não configurada no ambiente.' });
        return;
      }

      const playersList = Array.isArray(roomPlayers) && roomPlayers.length > 0
        ? roomPlayers.join(', ')
        : 'LucasBR, Sofia_CH, LukasNord';
      const targetLang = languageName || 'Português (Brasil)';
      const activityNote = playerActivity || 'explorando o mapa 3D';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Você controla jogadores bots amigáveis no servidor (${serverCountry ?? 'Brasil'}) do jogo "${gameTitle ?? 'ROCOrp'}" (cenário: ${biome ?? '3D'}). Idioma ativo do servidor/bot: ${targetLang}. Jogadores disponíveis na sala: ${playersList}. O jogador "${senderName ?? 'Jogador'}" está neste momento: "${activityNote}", e acabou de dizer no chat: "${playerMessage}". Gere 1 ou 2 respostas curtas, naturais e animadas estilo jogador de Roblox/Minecraft reagindo ao que o jogador está fazendo, no idioma ${targetLang} (ou se for um termo universal de jogo, mantenha natural e amigável). NUNCA use emojis e mantenha conteúdo 100% seguro e alegre para menores de idade.`,
        config: {
          systemInstruction: 'Responda apenas JSON válido. Nunca use emojis em nenhuma resposta. Nunca mencione política, violência, acidentes reais ou palavrões. Palavras respeitosas como Deus ou Jesus são permitidas. Mantenha falas curtas (máximo 15 palavras por mensagem), naturais para bots inteligentes estilo Roblox/Minecraft.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replies: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    author: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                  required: ['author', 'text'],
                },
              },
            },
            required: ['replies'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"replies":[]}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao gerar resposta de chat.';
      res.status(500).json({ error: message });
    }
  });

  // AI-powered custom low-poly game generator for ROCOrp
  app.post('/api/ai/generate-game', async (req, res) => {
    try {
      const { prompt } = req.body as { prompt?: string };
      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
        res.status(400).json({ error: 'Descreva a ideia do jogo com pelo menos 3 caracteres.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'GEMINI_API_KEY não configurada no ambiente.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Crie um novo jogo 3D low-poly para a plataforma ROCOrp baseado neste pedido do usuário: "${prompt.trim()}". Escolha o bioma e a regra de jogo mais compatíveis da lista permitida.`,
        config: {
          systemInstruction:
            'Você é o arquiteto de jogos da plataforma ROCOrp. Responda apenas JSON válido em português do Brasil. Nunca use emojis. Escolha biome entre: nordic_village, swiss_alps, swedish_archipelago, norwegian_fjord, sky_obby, dark_forest, colosseum, alpine_track, bern_farm, zurich_station, pirate_fort, arctic_lab, cyber_night, volcano_island, autumn_mansion, fjord_ops, ro2016_classic, swiss_market. Escolha ruleType entre: collect, delivery, rescue, obby, survival_crystals, arena, race, harvest, station, treasure, generators, hack, volcano, mansion, tactical, ro2016, supermarket. Escolha irla entre: 6+, 8+, 10+, 12+, 14+, 16+, 18+. Forneça accentHex e secondaryHex em hexadecimal (#RRGGBB).',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              irla: { type: Type.STRING },
              biome: { type: Type.STRING },
              ruleType: { type: Type.STRING },
              objectiveText: { type: Type.STRING },
              targetCount: { type: Type.INTEGER },
              defaultTime: { type: Type.STRING },
              defaultRain: { type: Type.BOOLEAN },
              accentHex: { type: Type.STRING },
              secondaryHex: { type: Type.STRING },
            },
            required: [
              'title',
              'description',
              'irla',
              'biome',
              'ruleType',
              'objectiveText',
              'targetCount',
              'defaultTime',
              'defaultRain',
              'accentHex',
              'secondaryHex',
            ],
          },
        },
      });

      const gameSpec = JSON.parse((response.text ?? '{}').trim());
      res.json({ game: gameSpec });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao gerar jogo com IA.';
      res.status(500).json({ error: message });
    }
  });

  // AI-powered ROCOrp Interactive Assistant (detects visible UI buttons & guides players across all games and Movie Editor)
  app.post('/api/ai/assistant-guide', async (req, res) => {
    try {
      const { question, contextSummary, visibleControls } = req.body as {
        question?: string;
        contextSummary?: string;
        visibleControls?: { id: string; label: string }[];
      };

      if (!question || typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Escreva uma pergunta para a Assistente ROCOrp.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Chave API do Google AI Studio (GEMINI_API_KEY) não configurada em Settings > Secrets.',
        });
        return;
      }

      const controlsText =
        Array.isArray(visibleControls) && visibleControls.length > 0
          ? visibleControls.map((c) => `- id: "${c.id}" => "${c.label}"`).join('\n')
          : 'Nenhum botão mapeado detectado na tela atual.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Você é a Assistente Inteligente oficial do ROCOrp. Ajude o jogador a encontrar botões, entender recursos e jogar qualquer jogo do ROCOrp (incluindo "Faça Seu Filme", Editor de Filme, "MyIndustry", "Trabalhe em um Mercado Suíço", "RO2016", Jogos de Esportes, Terror e Aventura, Rocorp Studio, Avatar 3D).

Estado atual detectado na tela do usuário:
${contextSummary || 'Dashboard ROCOrp'}

Controles/botões atualmente visíveis e detectados na tela (com seus IDs):
${controlsText}

Pergunta do jogador: "${question.trim()}"

Se a pergunta pedir onde clicar ou qual botão usar, escolha o "highlightId" EXATO da lista de controles visíveis acima (ou string vazia se o botão estiver em outra tela — nesse caso explique como chegar lá e aponte o botão de navegação visível). Dê passos curtos e claros em português do Brasil, sem emojis.`,
        config: {
          systemInstruction:
            'Responda apenas JSON válido em português do Brasil. Nunca use emojis. Seja direta, amigável e prática para jogadores de todas as idades.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              highlightId: { type: Type.STRING },
              highlightLabel: { type: Type.STRING },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['answer', 'highlightId', 'highlightLabel', 'steps'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao consultar a Assistente ROCOrp.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ROCOrp server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
