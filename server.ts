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

  // AI-powered in-game multiplayer chat replies from NPC/room players
  app.post('/api/ai/chat-reply', async (req, res) => {
    try {
      const { gameTitle, biome, playerMessage, roomPlayers, senderName } = req.body as {
        gameTitle?: string;
        biome?: string;
        playerMessage?: string;
        roomPlayers?: string[];
        senderName?: string;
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

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Você controla jogadores online dentro do servidor do jogo "${gameTitle ?? 'ROCOrp'}" (cenário: ${biome ?? '3D'}). Jogadores disponíveis na sala: ${playersList}. O jogador "${senderName ?? 'Jogador'}" acabou de dizer no chat: "${playerMessage}". Gere 1 ou 2 respostas curtas, naturais e amigáveis em português do Brasil (sem usar nenhum emoji) como se fossem outros jogadores reais respondendo no chat do jogo.`,
        config: {
          systemInstruction: 'Responda apenas JSON válido. Nunca use emojis em nenhuma resposta. Mantenha falas curtas (máximo 14 palavras por mensagem), naturais para chat de jogo 3D.',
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
