export interface ModerationResult {
  sanitized: string;
  flagged: boolean;
  reasons: string[];
  botWarning?: string;
}

// Positive, sacred and respectful terms that must NEVER be censored in ROCOrp
const SACRED_EXEMPTIONS: string[] = [
  'jesus',
  'deus',
  'cristo',
  'são brás',
  'sao bras',
  'são bento',
  'sao bento',
  'espírito santo',
  'espirito santo',
  'nossa senhora',
  'são josé',
  'sao jose',
  'são francisco',
  'sao francisco',
  'senhor',
  'amém',
  'amem',
  'abençoe',
  'abencoe',
  'paz',
  'igreja',
  'oração',
  'oracao',
];

const PROFANITY_AND_TOXIC_WORDS: string[] = [
  'porra',
  'caralho',
  'merda',
  'bosta',
  'puta',
  'puto',
  'desgraça',
  'desgraca',
  'desgraçado',
  'desgracado',
  'arrombado',
  'fdp',
  'vsf',
  'pqp',
  'vtnc',
  'otario',
  'otário',
  'idiota',
  'imbecil',
  'burro',
  'babaca',
  'escroto',
  'vagabundo',
  'piranha',
  'cuzão',
  'cuzao',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'mierda',
  'pendejo',
  'cabron',
  'cabrão',
  'lixo',
  'não presta',
  'nao presta',
  'porcaria',
  'inútil',
  'inutil',
  'odeio esse jogo',
  'hackear',
  'hacker',
  'vou hackear',
  'roubar conta',
  'derrubar servidor',
];

const POLITICS_WORDS: string[] = [
  'política',
  'politica',
  'político',
  'politico',
  'eleição',
  'eleicao',
  'eleições',
  'eleicoes',
  'presidente',
  'deputado',
  'senador',
  'governador',
  'prefeito',
  'partido político',
  'partido politico',
  'comunismo',
  'socialismo',
  'capitalismo',
  'esquerda',
  'direita',
  'corrupção',
  'corrupcao',
  'impeachment',
  'protesto político',
  'protesto politico',
  'urna eletrônica',
  'urna eletronica',
];

const REAL_WORLD_TRAGEDY_WORDS: string[] = [
  'acidente',
  'tragédia',
  'tragedia',
  'tiroteio',
  'assassinato',
  'homicídio',
  'homicidio',
  'suicídio',
  'suicidio',
  'atentado',
  'sequestro',
  'colisão fatal',
  'colisao fatal',
  'catástrofe',
  'catastrofe',
];

function stripAccents(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function moderateChatMessage(raw: string): ModerationResult {
  let working = raw;
  const reasons = new Set<string>();

  // 1. Protect sacred/positive expressions using temporary placeholders
  const placeholders: { token: string; original: string }[] = [];
  SACRED_EXEMPTIONS.forEach((phrase, idx) => {
    const normPhrase = stripAccents(phrase);
    const regex = new RegExp(`\\b(${escapeRegExp(phrase)}|${escapeRegExp(normPhrase)})\\b`, 'gi');
    working = working.replace(regex, (match) => {
      const token = `__SACRED_KEEP_${idx}_${placeholders.length}__`;
      placeholders.push({ token, original: match });
      return token;
    });
  });

  // 2. Mask excessive numeric spam (6+ consecutive digits or repetitive number dumps)
  if (/\b\d{6,}\b/.test(working)) {
    reasons.add('números excessivos');
    working = working.replace(/\b\d{6,}\b/g, (m) => '*'.repeat(Math.min(8, m.length)));
  }

  // 3. Mask long character spam (7+ repeated characters)
  if (/(.)\1{6,}/i.test(working)) {
    reasons.add('spam de caracteres');
    working = working.replace(/(.)\1{6,}/gi, (m) => `${m[0]}${'*'.repeat(4)}`);
  }

  // 4. Mask profanity & toxic attacks (hackear, lixo, não presta, palavrões)
  PROFANITY_AND_TOXIC_WORDS.forEach((word) => {
    const norm = stripAccents(word);
    const regex = new RegExp(`\\b(${escapeRegExp(word)}|${escapeRegExp(norm)})\\b`, 'gi');
    if (regex.test(working)) {
      reasons.add('linguagem imprópria ou ofensiva');
      working = working.replace(regex, (m) => '*'.repeat(Math.max(3, m.length)));
    }
  });

  // 5. Mask politics
  POLITICS_WORDS.forEach((word) => {
    const norm = stripAccents(word);
    const regex = new RegExp(`\\b(${escapeRegExp(word)}|${escapeRegExp(norm)})\\b`, 'gi');
    if (regex.test(working)) {
      reasons.add('assuntos políticos');
      working = working.replace(regex, (m) => '*'.repeat(Math.max(3, m.length)));
    }
  });

  // 6. Mask real-world accidents / tragedies / unsafe topics for minors
  REAL_WORLD_TRAGEDY_WORDS.forEach((word) => {
    const norm = stripAccents(word);
    const regex = new RegExp(`\\b(${escapeRegExp(word)}|${escapeRegExp(norm)})\\b`, 'gi');
    if (regex.test(working)) {
      reasons.add('alertas sensíveis da vida real');
      working = working.replace(regex, (m) => '*'.repeat(Math.max(3, m.length)));
    }
  });

  // 7. Restore protected sacred/positive words untouched
  placeholders.forEach(({ token, original }) => {
    working = working.replace(token, original);
  });

  const flagged = reasons.size > 0;
  const reasonText = Array.from(reasons).join(', ');
  return {
    sanitized: working,
    flagged,
    reasons: Array.from(reasons),
    botWarning: flagged
      ? `Moderador Bot: Algumas palavras (${reasonText}) foram censuradas com * para proteger menores de idade e manter o ROCOrp seguro e alegre.`
      : undefined,
  };
}
