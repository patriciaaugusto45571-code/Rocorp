export type IndustryCategory =
  | 'tubos'
  | 'agua'
  | 'energia'
  | 'extracao'
  | 'petroleo'
  | 'quimica'
  | 'produtos'
  | 'logistica'
  | 'ambiental'
  | 'controle';

export type PipeMaterialType = 'ferrujo' | 'ferro' | 'plastico';

export type PipeShapeType =
  | 'reto'
  | 'cotovelo'
  | 'jun_t'
  | 'cruzamento'
  | 'valvula'
  | 'ponte'
  | 'bomba'
  | 'filtro'
  | 'medidor'
  | 'tanque'
  | 'coletor'
  | 'ralo'
  | 'sifao'
  | 'flange'
  | 'antirretorno';

export interface IndustryMachineDef {
  id: string;
  code: number;
  name: string;
  category: IndustryCategory;
  description: string;
  cost: number;
  waterDelta: number;      // + produces, - consumes
  powerDelta: number;      // + produces, - consumes
  oilDelta: number;        // + produces crude oil, - consumes
  gasolineDelta: number;   // + produces gasoline, - consumes
  chemicalDelta: number;   // + produces chemicals, - consumes
  productDelta: number;    // + produces finished goods
  pollutionDelta: number;  // + adds pollution, - cleans pollution
  noiseDbDelta: number;    // + adds noise dB, - reduces noise dB
  pipeMaterial?: PipeMaterialType;
  pipeShape?: PipeShapeType;
  accentHex: string;
  tier: 1 | 2 | 3;
}

export const INDUSTRY_CATEGORIES: { id: IndustryCategory | 'todas'; label: string }[] = [
  { id: 'todas', label: 'Todas (300)' },
  { id: 'tubos', label: 'Tubos e Encanamento' },
  { id: 'agua', label: 'Usinas de Água' },
  { id: 'energia', label: 'Usinas de Energia' },
  { id: 'extracao', label: 'Extração e Petróleo' },
  { id: 'petroleo', label: 'Refinaria e Gasolina' },
  { id: 'quimica', label: 'Química e Reatores' },
  { id: 'produtos', label: 'Fábricas de Produtos' },
  { id: 'logistica', label: 'Esteiras e Logística' },
  { id: 'ambiental', label: 'Anti-Poluição e Ruído' },
  { id: 'controle', label: 'Núcleos e Robótica' },
];

export const MYINDUSTRY_TUTORIAL_STEPS = [
  {
    step: 1,
    title: 'Terreno Limpo: Comece do Zero',
    body: 'No início de MyIndustry não existe nenhuma máquina construída. Explore o terreno: a faixa azul à esquerda é o Rio de Água, as poças escuras são Jazidas de Petróleo e as rochas coloridas são Minérios.',
    hint: 'Selecione "Usina de Água" ou "Bomba d\'Água" na barra inferior e clique próximo ao rio para construir.',
  },
  {
    step: 2,
    title: 'Energia e Encanamento (Ferrujo, Ferro ou Plástico)',
    body: 'Toda indústria precisa de Energia elétrica e Tubulação. Na aba "Tubos e Encanamento" há 45 modelos em 3 materiais: Ferrujo (barato, mas gera poluição), Ferro (resistente) e Plástico (limpo para químicos).',
    hint: 'Construa uma Usina de Energia e conecte linhas de tubos. Pressione R para girar a peça antes de posicionar.',
  },
  {
    step: 3,
    title: 'Petróleo, Gasolina e Substâncias Químicas',
    body: 'Instale uma Bomba de Petróleo na jazida escura, envie para uma Refinaria de Gasolina e abasteça Reatores Químicos para sintetizar polímeros, ácidos e solventes industriais.',
    hint: 'Construa 1 Bomba de Petróleo, 1 Refinaria de Gasolina e 1 Reator Químico.',
  },
  {
    step: 4,
    title: 'Produtos, Poluição e Barulho (Cuidado!)',
    body: 'Fábricas geram Produtos valiosos, mas também aumentam a Poluição e o Barulho (dB). Se a Poluição passar de 75% ou o Barulho passar de 85 dB, a produção cai! Construa Filtros de Fumaça e Barreiras Acústicas para proteger o vale.',
    hint: 'Fique de olho nos medidores de Poluição e Barulho no topo da tela.',
  },
];

function buildCatalog(): IndustryMachineDef[] {
  const list: IndustryMachineDef[] = [];
  let code = 1;

  // 1. TUBOS E ENCANAMENTO (45 máquinas: 15 formatos × 3 materiais: Ferrujo, Ferro, Plástico)
  const pipeMaterials: {
    mat: PipeMaterialType;
    label: string;
    costMult: number;
    pollution: number;
    noise: number;
    hex: string;
  }[] = [
    { mat: 'ferrujo', label: 'Ferrujo', costMult: 1, pollution: 1.4, noise: 1.2, hex: '#B45309' },
    { mat: 'ferro', label: 'Ferro', costMult: 2, pollution: 0.3, noise: 0.6, hex: '#64748B' },
    { mat: 'plastico', label: 'Plástico', costMult: 2.5, pollution: 0, noise: 0.2, hex: '#0EA5E9' },
  ];

  const pipeShapes: { shape: PipeShapeType; label: string; waterBoost: number; chemBoost: number }[] = [
    { shape: 'reto', label: 'Tubo Reto', waterBoost: 2, chemBoost: 1 },
    { shape: 'cotovelo', label: 'Cotovelo 90°', waterBoost: 2, chemBoost: 1 },
    { shape: 'jun_t', label: 'Junção em T', waterBoost: 3, chemBoost: 1 },
    { shape: 'cruzamento', label: 'Cruzamento 4-Vias', waterBoost: 3, chemBoost: 2 },
    { shape: 'valvula', label: 'Válvula de Pressão', waterBoost: 4, chemBoost: 2 },
    { shape: 'ponte', label: 'Ponte Hidráulica', waterBoost: 3, chemBoost: 1 },
    { shape: 'bomba', label: 'Bomba de Linha', waterBoost: 8, chemBoost: 3 },
    { shape: 'filtro', label: 'Filtro de Tubulação', waterBoost: 2, chemBoost: 2 },
    { shape: 'medidor', label: 'Medidor de Fluxo', waterBoost: 1, chemBoost: 1 },
    { shape: 'tanque', label: 'Tanque Tampão', waterBoost: 6, chemBoost: 4 },
    { shape: 'coletor', label: 'Coletor Subterrâneo', waterBoost: 5, chemBoost: 2 },
    { shape: 'ralo', label: 'Ralo de Drenagem', waterBoost: 4, chemBoost: 0 },
    { shape: 'sifao', label: 'Sifão Químico', waterBoost: 1, chemBoost: 5 },
    { shape: 'flange', label: 'Conector Flangeado', waterBoost: 3, chemBoost: 2 },
    { shape: 'antirretorno', label: 'Válvula Antirretorno', waterBoost: 4, chemBoost: 2 },
  ];

  for (const pm of pipeMaterials) {
    for (const ps of pipeShapes) {
      list.push({
        id: `pipe_${pm.mat}_${ps.shape}`,
        code: code++,
        name: `${ps.label} de ${pm.label}`,
        category: 'tubos',
        description:
          pm.mat === 'ferrujo'
            ? `Encanamento econômico de aço enferrujado. Transfere fluidos com leve vazamento de poluição.`
            : pm.mat === 'ferro'
            ? `Encanamento pesado de ferro fundido para alta pressão industrial.`
            : `Encanamento anticorrosivo de plástico PVC, ideal para água limpa e substâncias químicas.`,
        cost: Math.round(4 * pm.costMult),
        waterDelta: ps.shape === 'bomba' ? 4 : 0,
        powerDelta: ps.shape === 'bomba' ? -1 : 0,
        oilDelta: 0,
        gasolineDelta: 0,
        chemicalDelta: ps.shape === 'sifao' ? 1 : 0,
        productDelta: 0,
        pollutionDelta: ps.shape === 'filtro' ? -1.5 : pm.pollution,
        noiseDbDelta: pm.noise,
        pipeMaterial: pm.mat,
        pipeShape: ps.shape,
        accentHex: pm.hex,
        tier: pm.mat === 'ferrujo' ? 1 : pm.mat === 'ferro' ? 2 : 3,
      });
    }
  }

  // Helper to expand industrial blueprints across 3 tiers (Básico, Avançado, Mega) -> guarantees rich variety > 295!
  const addTieredSet = (
    category: IndustryCategory,
    bases: {
      slug: string;
      name: string;
      desc: string;
      cost: number;
      water: number;
      power: number;
      oil: number;
      gasoline: number;
      chemical: number;
      product: number;
      pollution: number;
      noise: number;
      hex: string;
    }[],
    tiers: { suffix: string; tier: 1 | 2 | 3; mult: number }[]
  ) => {
    for (const b of bases) {
      for (const t of tiers) {
        list.push({
          id: `${b.slug}_t${t.tier}`,
          code: code++,
          name: `${b.name}${t.suffix}`,
          category,
          description: b.desc,
          cost: Math.round(b.cost * t.mult),
          waterDelta: Math.round(b.water * t.mult),
          powerDelta: Math.round(b.power * t.mult),
          oilDelta: Math.round(b.oil * t.mult),
          gasolineDelta: Math.round(b.gasoline * t.mult),
          chemicalDelta: Math.round(b.chemical * t.mult),
          productDelta: Math.round(b.product * t.mult),
          pollutionDelta: Number((b.pollution * (t.tier === 3 ? 1.5 : t.tier === 2 ? 1.2 : 1)).toFixed(1)),
          noiseDbDelta: Number((b.noise * (t.tier === 3 ? 1.4 : t.tier === 2 ? 1.15 : 1)).toFixed(1)),
          accentHex: b.hex,
          tier: t.tier,
        });
      }
    }
  };

  const standard3Tiers: { suffix: string; tier: 1 | 2 | 3; mult: number }[] = [
    { suffix: '', tier: 1, mult: 1 },
    { suffix: ' Mk-II', tier: 2, mult: 1.8 },
    { suffix: ' Industrial', tier: 3, mult: 2.8 },
  ];

  // 2. USINAS DE ÁGUA (10 bases × 3 tiers = 30)
  addTieredSet(
    'agua',
    [
      { slug: 'usina_agua', name: 'Usina de Água', desc: 'Capta e pressuriza grandes volumes de água do rio para toda a rede.', cost: 25, water: 18, power: -4, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0.5, noise: 4, hex: '#0284C7' },
      { slug: 'bomba_fluvial', name: 'Bomba Fluvial', desc: 'Sucção rápida de água bruta na margem.', cost: 15, water: 12, power: -2, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0.3, noise: 3, hex: '#38BDF8' },
      { slug: 'torre_resfriamento', name: 'Torre de Resfriamento', desc: 'Recicla água aquecida das usinas térmicas e químicas.', cost: 35, water: 15, power: -3, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0.2, noise: 5, hex: '#0EA5E9' },
      { slug: 'estacao_ete', name: 'Estação de Tratamento ETE', desc: 'Limpa água contaminada e reduz poluição hídrica.', cost: 45, water: 10, power: -5, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -4.5, noise: 3, hex: '#06B6D4' },
      { slug: 'dessalinizadora', name: 'Dessalinizadora Alpina', desc: 'Purifica água mineral para reatores químicos.', cost: 40, water: 14, power: -6, oil: 0, gasoline: 0, chemical: 2, product: 0, pollution: 0.8, noise: 4, hex: '#22D3EE' },
      { slug: 'caldeira_vapor', name: 'Caldeira de Vapor', desc: 'Aquece água pressurizada para turbinas.', cost: 30, water: -4, power: 10, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 2.5, noise: 6, hex: '#0369A1' },
      { slug: 'condensador', name: 'Condensador Atmosférico', desc: 'Extrai umidade do ar para abastecer linhas remotas.', cost: 28, water: 8, power: -3, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0, noise: 2, hex: '#7DD3FC' },
      { slug: 'reservatorio', name: 'Reservatório Elevado', desc: 'Aumenta a pressão hidráulica da rede de tubos.', cost: 22, water: 9, power: 0, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0, noise: 1, hex: '#0284C7' },
      { slug: 'micro_hidro', name: 'Micro-Hidro Turbinada', desc: 'Gera água bombeada e energia limpa em queda d\'água.', cost: 50, water: 12, power: 12, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0, noise: 3, hex: '#14B8A6' },
      { slug: 'pressurizador', name: 'Pressurizador Hidráulico', desc: 'Acelera fluxo de água em tubulações longas.', cost: 26, water: 11, power: -2, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0.2, noise: 3.5, hex: '#0EA5E9' },
    ],
    standard3Tiers
  );

  // 3. USINAS DE ENERGIA (10 bases × 3 tiers = 30)
  addTieredSet(
    'energia',
    [
      { slug: 'usina_energia', name: 'Usina de Energia', desc: 'Gera energia elétrica estável consumindo água de resfriamento.', cost: 30, water: -4, power: 28, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 3.5, noise: 7, hex: '#FACC15' },
      { slug: 'painel_solar', name: 'Painel Solar Fotovoltaico', desc: 'Energia 100% limpa e silenciosa sem poluição.', cost: 35, water: 0, power: 12, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0, noise: 0, hex: '#3B82F6' },
      { slug: 'turbina_eolica', name: 'Turbina Eólica Alpina', desc: 'Aproveita ventos da montanha com baixo ruído.', cost: 42, water: 0, power: 18, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0, noise: 1.5, hex: '#E2E8F0' },
      { slug: 'gerador_gasolina', name: 'Gerador a Gasolina', desc: 'Alta potência elétrica queimando gasolina refinada.', cost: 38, water: 0, power: 36, oil: 0, gasoline: -4, chemical: 0, product: 0, pollution: 6.5, noise: 11, hex: '#F97316' },
      { slug: 'usina_termeletrica', name: 'Usina Termelétrica', desc: 'Mega usina térmica de alta capacidade com alto ruído e fumaça.', cost: 65, water: -8, power: 52, oil: -4, gasoline: 0, chemical: 0, product: 0, pollution: 11, noise: 14, hex: '#DC2626' },
      { slug: 'hidreletrica', name: 'Usina Hidrelétrica', desc: 'Converte fluxo de água em energia elétrica contínua.', cost: 60, water: -6, power: 40, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0.4, noise: 5, hex: '#0284C7' },
      { slug: 'reator_geotermico', name: 'Usina Geotérmica', desc: 'Extrai calor do subsolo para energia constante e limpa.', cost: 70, water: -3, power: 34, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0.6, noise: 4, hex: '#EA580C' },
      { slug: 'subestacao', name: 'Subestação Elétrica', desc: 'Distribui energia pelas fábricas próximas.', cost: 20, water: 0, power: 8, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0, noise: 2, hex: '#EAB308' },
      { slug: 'bateria_industrial', name: 'Banco de Baterias', desc: 'Estabiliza picos de carga na rede elétrica.', cost: 32, water: 0, power: 10, oil: 0, gasoline: 0, chemical: -1, product: 0, pollution: 0.4, noise: 0.5, hex: '#10B981' },
      { slug: 'turbina_vapor', name: 'Turbina a Vapor', desc: 'Gerador mecânico de alta rotação para indústrias.', cost: 48, water: -5, power: 32, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 2.2, noise: 8, hex: '#F59E0B' },
    ],
    standard3Tiers
  );

  // 4. EXTRAÇÃO E PETRÓLEO (10 bases × 3 tiers = 30)
  addTieredSet(
    'extracao',
    [
      { slug: 'bomba_petroleo', name: 'Bomba de Petróleo', desc: 'Extrai petróleo bruto do subsolo (gera vibração e ruído).', cost: 32, water: -2, power: -6, oil: 14, gasoline: 0, chemical: 0, product: 0, pollution: 5.5, noise: 9, hex: '#1E293B' },
      { slug: 'sonda_petroleo', name: 'Sonda Petrolífera Profunda', desc: 'Perfuração pesada para reservas de petróleo bruto.', cost: 55, water: -4, power: -10, oil: 24, gasoline: 0, chemical: 0, product: 0, pollution: 8.5, noise: 12, hex: '#0F172A' },
      { slug: 'broca_mecanica', name: 'Broca Mecânica de Minério', desc: 'Extrai ferro e cobre diretamente das rochas.', cost: 20, water: 0, power: -4, oil: 0, gasoline: 0, chemical: 0, product: 3, pollution: 2.2, noise: 7, hex: '#94A3B8' },
      { slug: 'extrator_pneumatico', name: 'Extrator Pneumático', desc: 'Perfuratriz rápida movida a ar comprimido.', cost: 34, water: -1, power: -6, oil: 0, gasoline: 0, chemical: 0, product: 5, pollution: 2.8, noise: 8.5, hex: '#64748B' },
      { slug: 'escavadeira_ferro', name: 'Escavadeira de Ferro', desc: 'Extrai minério bruto em grande escala.', cost: 45, water: 0, power: -8, oil: 0, gasoline: -1, chemical: 0, product: 7, pollution: 4.0, noise: 10, hex: '#475569' },
      { slug: 'mineradora_cobre', name: 'Mineradora de Cobre', desc: 'Fornece cobre condutor para usinas e fábricas.', cost: 28, water: 0, power: -5, oil: 0, gasoline: 0, chemical: 0, product: 4, pollution: 1.8, noise: 6.5, hex: '#D97706' },
      { slug: 'draga_quartzo', name: 'Draga de Quartzo e Areia', desc: 'Colhe sílica para vidro e tubulação plástica.', cost: 26, water: -2, power: -4, oil: 0, gasoline: 0, chemical: 2, product: 2, pollution: 1.5, noise: 6, hex: '#FDE68A' },
      { slug: 'extrator_enxofre', name: 'Extrator de Enxofre', desc: 'Matéria-prima essencial para ácidos químicos.', cost: 36, water: -2, power: -6, oil: 0, gasoline: 0, chemical: 5, product: 0, pollution: 4.5, noise: 7, hex: '#EAB308' },
      { slug: 'perfuratriz_laser', name: 'Perfuratriz Laser', desc: 'Corte mineral de precisão com menor ruído.', cost: 68, water: -3, power: -14, oil: 0, gasoline: 0, chemical: 0, product: 10, pollution: 1.0, noise: 3, hex: '#38BDF8' },
      { slug: 'plataforma_oleo', name: 'Plataforma de Óleo Pesado', desc: 'Extrai alto volume de petróleo com forte impacto ambiental.', cost: 72, water: -5, power: -12, oil: 30, gasoline: 0, chemical: 0, product: 0, pollution: 11, noise: 13, hex: '#334155' },
    ],
    standard3Tiers
  );

  // 5. REFINARIA DE PETRÓLEO E GASOLINA (10 bases × 3 tiers = 30)
  addTieredSet(
    'petroleo',
    [
      { slug: 'refinaria_gasolina', name: 'Refinaria de Gasolina', desc: 'Refina petróleo bruto em gasolina de alta octanagem.', cost: 48, water: -4, power: -8, oil: -10, gasoline: 14, chemical: 2, product: 0, pollution: 7.5, noise: 9.5, hex: '#EA580C' },
      { slug: 'torre_destilacao', name: 'Torre de Destilação Fracionada', desc: 'Separa petróleo bruto em combustíveis e nafta química.', cost: 58, water: -5, power: -10, oil: -14, gasoline: 12, chemical: 6, product: 0, pollution: 8.5, noise: 10, hex: '#F97316' },
      { slug: 'craqueador', name: 'Craqueador Catalítico', desc: 'Converte frações pesadas em gasolina extra.', cost: 64, water: -4, power: -12, oil: -8, gasoline: 18, chemical: 3, product: 0, pollution: 9.0, noise: 10.5, hex: '#C2410C' },
      { slug: 'dessulfurizador', name: 'Dessulfurizador de Combustível', desc: 'Limpa enxofre da gasolina reduzindo fumaça tóxica.', cost: 44, water: -3, power: -7, oil: -4, gasoline: 8, chemical: 4, product: 0, pollution: -2.0, noise: 6, hex: '#FB923C' },
      { slug: 'tanque_petroleo', name: 'Tanque de Petróleo Bruto', desc: 'Estabiliza reserva de óleo para refinarias.', cost: 22, water: 0, power: -1, oil: 4, gasoline: 0, chemical: 0, product: 0, pollution: 1.0, noise: 1, hex: '#475569' },
      { slug: 'tanque_gasolina', name: 'Tanque de Gasolina', desc: 'Armazena gasolina pressurizada para distribuição.', cost: 24, water: 0, power: -1, oil: 0, gasoline: 5, chemical: 0, product: 0, pollution: 0.8, noise: 1, hex: '#F59E0B' },
      { slug: 'misturador_octanagem', name: 'Misturador de Octanagem', desc: 'Aditiva gasolina aumentando o rendimento dos geradores.', cost: 40, water: 0, power: -6, oil: 0, gasoline: 10, chemical: -3, product: 2, pollution: 3.5, noise: 5.5, hex: '#D97706' },
      { slug: 'refinaria_diesel', name: 'Refinaria de Diesel', desc: 'Produz combustível pesado para máquinas pesadas.', cost: 50, water: -4, power: -8, oil: -10, gasoline: 11, chemical: 1, product: 1, pollution: 8.0, noise: 9, hex: '#B45309' },
      { slug: 'planta_querosene', name: 'Planta de Querosene', desc: 'Destilado refinado para turbinas de alto empuxo.', cost: 54, water: -3, power: -9, oil: -9, gasoline: 12, chemical: 2, product: 2, pollution: 6.5, noise: 8.5, hex: '#EA580C' },
      { slug: 'terminal_combustivel', name: 'Terminal de Combustível', desc: 'Exporta gasolina refinada gerando receita industrial.', cost: 46, water: 0, power: -4, oil: 0, gasoline: -4, chemical: 0, product: 8, pollution: 2.5, noise: 5, hex: '#F97316' },
    ],
    standard3Tiers
  );

  // 6. INDÚSTRIA QUÍMICA E REATORES (12 bases -> 35 máquinas)
  addTieredSet(
    'quimica',
    [
      { slug: 'reator_quimico', name: 'Reator Químico', desc: 'Sintetiza substâncias químicas a partir de água e petróleo.', cost: 45, water: -5, power: -9, oil: -4, gasoline: 0, chemical: 14, product: 0, pollution: 6.8, noise: 7.5, hex: '#8B5CF6' },
      { slug: 'misturador_acido', name: 'Misturador de Ácido Sulfúrico', desc: 'Produz reagentes corrosivos de alta concentração.', cost: 52, water: -6, power: -10, oil: 0, gasoline: 0, chemical: 18, product: 0, pollution: 8.2, noise: 8, hex: '#A855F7' },
      { slug: 'camara_polimero', name: 'Câmara de Polimerização (Plástico)', desc: 'Converte nafta e químicos em resina para tubos plásticos.', cost: 48, water: -3, power: -8, oil: -4, gasoline: 0, chemical: 10, product: 6, pollution: 4.8, noise: 6.5, hex: '#38BDF8' },
      { slug: 'sintetizador_amonia', name: 'Sintetizador de Amônia', desc: 'Reator de alta pressão para química pesada.', cost: 56, water: -5, power: -11, oil: 0, gasoline: 0, chemical: 16, product: 2, pollution: 6.0, noise: 8.5, hex: '#7C3AED' },
      { slug: 'eletrolisador', name: 'Eletrolisador Químico', desc: 'Separa água em hidrogênio e reagentes puros.', cost: 50, water: -8, power: -14, oil: 0, gasoline: 0, chemical: 14, product: 1, pollution: 1.5, noise: 4.5, hex: '#06B6D4' },
      { slug: 'destilador_solvente', name: 'Destilador de Solventes', desc: 'Refina solventes industriais para linhas de pintura.', cost: 42, water: -3, power: -7, oil: -3, gasoline: 0, chemical: 12, product: 2, pollution: 5.2, noise: 6, hex: '#9333EA' },
      { slug: 'cristalizador', name: 'Cristalizador Mineral', desc: 'Forma cristais de silício e sais químicos.', cost: 46, water: -4, power: -8, oil: 0, gasoline: 0, chemical: 11, product: 4, pollution: 2.5, noise: 5, hex: '#6366F1' },
      { slug: 'centrifuga_quimica', name: 'Centrífuga Química', desc: 'Separa compostos químicos por rotação intensa.', cost: 38, water: -2, power: -9, oil: 0, gasoline: 0, chemical: 10, product: 2, pollution: 3.0, noise: 9.5, hex: '#C084FC' },
      { slug: 'autoclave', name: 'Autoclave Industrial', desc: 'Esteriliza e cura compostos químicos sob vapor.', cost: 44, water: -5, power: -8, oil: 0, gasoline: 0, chemical: 9, product: 4, pollution: 2.8, noise: 6.5, hex: '#818CF8' },
      { slug: 'fabrica_fertilizante', name: 'Planta de Fertilizantes', desc: 'Transforma químicos em insumos agrícolas.', cost: 40, water: -4, power: -6, oil: 0, gasoline: 0, chemical: -5, product: 9, pollution: 3.2, noise: 5.5, hex: '#22C55E' },
      { slug: 'lab_catalisador', name: 'Laboratório de Catalisadores', desc: 'Otimiza fórmulas químicas reduzindo desperdício.', cost: 60, water: -2, power: -10, oil: 0, gasoline: 0, chemical: 15, product: 3, pollution: 1.2, noise: 3, hex: '#A78BFA' },
    ],
    standard3Tiers
  );
  // + 2 extra unique chemical machines to hit 35
  list.push(
    {
      id: 'tanque_criogenico_n2',
      code: code++,
      name: 'Tanque Criogênico de Nitrogênio',
      category: 'quimica',
      description: 'Armazena compostos químicos em temperaturas ultrabaixas.',
      cost: 55,
      waterDelta: -2,
      powerDelta: -7,
      oilDelta: 0,
      gasolineDelta: 0,
      chemicalDelta: 12,
      productDelta: 0,
      pollutionDelta: 0.5,
      noiseDbDelta: 3.5,
      accentHex: '#67E8F9',
      tier: 2,
    },
    {
      id: 'neutralizador_acido',
      code: code++,
      name: 'Neutralizador de Efluentes Químicos',
      category: 'quimica',
      description: 'Processa rejeitos químicos reduzindo poluição tóxica.',
      cost: 62,
      waterDelta: -4,
      powerDelta: -8,
      oilDelta: 0,
      gasolineDelta: 0,
      chemicalDelta: 6,
      productDelta: 0,
      pollutionDelta: -6.0,
      noiseDbDelta: 4,
      accentHex: '#10B981',
      tier: 3,
    }
  );

  // 7. FÁBRICAS DE PRODUTOS E MANUFATURA (11 bases × 3 + 2 = 35)
  addTieredSet(
    'produtos',
    [
      { slug: 'fabrica_produtos', name: 'Fábrica de Produtos', desc: 'Produz bens industriais usando energia, água e químicos.', cost: 45, water: -4, power: -10, oil: 0, gasoline: 0, chemical: -4, product: 16, pollution: 5.5, noise: 9, hex: '#10B981' },
      { slug: 'prensa_hidraulica', name: 'Prensa Hidráulica', desc: 'Estampa chapas metálicas com alto impacto sonoro.', cost: 32, water: -2, power: -7, oil: 0, gasoline: 0, chemical: 0, product: 10, pollution: 2.5, noise: 11, hex: '#64748B' },
      { slug: 'fornalha_aco', name: 'Fornalha de Aço', desc: 'Funde ferro bruto em vigas industriais.', cost: 42, water: -3, power: -8, oil: -2, gasoline: 0, chemical: 0, product: 14, pollution: 7.5, noise: 8.5, hex: '#EF4444' },
      { slug: 'torno_cnc', name: 'Torno CNC de Precisão', desc: 'Usina peças metálicas com alta eficiência.', cost: 48, water: -1, power: -9, oil: 0, gasoline: 0, chemical: -1, product: 15, pollution: 1.8, noise: 6.5, hex: '#3B82F6' },
      { slug: 'linha_motores', name: 'Linha de Montagem de Motores', desc: 'Monta motores industriais para exportação.', cost: 68, water: -3, power: -14, oil: 0, gasoline: -2, chemical: -3, product: 24, pollution: 5.0, noise: 10.5, hex: '#F59E0B' },
      { slug: 'fabrica_circuitos', name: 'Fábrica de Circuitos Eletrônicos', desc: 'Combina silício e químicos para placas lógicas.', cost: 64, water: -4, power: -12, oil: 0, gasoline: 0, chemical: -5, product: 22, pollution: 3.2, noise: 4.5, hex: '#06B6D4' },
      { slug: 'extrusora_tubos', name: 'Extrusora de Tubos Plásticos', desc: 'Molda resina química em tubos PVC industriais.', cost: 36, water: -2, power: -6, oil: 0, gasoline: 0, chemical: -3, product: 12, pollution: 2.4, noise: 6, hex: '#0EA5E9' },
      { slug: 'fundicao_ferro', name: 'Fundição de Ferro', desc: 'Produz válvulas e conexões de ferro fundido.', cost: 40, water: -3, power: -7, oil: 0, gasoline: 0, chemical: 0, product: 13, pollution: 6.2, noise: 8, hex: '#78716C' },
      { slug: 'fabrica_engrenagens', name: 'Fábrica de Engrenagens', desc: 'Forja eixos e transmissões mecânicas.', cost: 34, water: -1, power: -6, oil: 0, gasoline: 0, chemical: 0, product: 11, pollution: 2.0, noise: 7.5, hex: '#94A3B8' },
      { slug: 'empacotadora', name: 'Empacotadora Automática', desc: 'Embala produtos prontos para venda no mercado.', cost: 28, water: 0, power: -5, oil: 0, gasoline: 0, chemical: -1, product: 10, pollution: 1.0, noise: 5, hex: '#22C55E' },
      { slug: 'fabrica_vidro', name: 'Forno de Vidro Industrial', desc: 'Funde quartzo em painéis solares e visores.', cost: 38, water: -2, power: -9, oil: 0, gasoline: 0, chemical: -2, product: 13, pollution: 4.0, noise: 6, hex: '#BAE6FD' },
    ],
    standard3Tiers
  );
  list.push(
    {
      id: 'montadora_turbinas_pro',
      code: code++,
      name: 'Montadora de Turbinas Pesadas',
      category: 'produtos',
      description: 'Linha avançada para produção de turbinas de alto valor.',
      cost: 88,
      waterDelta: -4,
      powerDelta: -16,
      oilDelta: 0,
      gasolineDelta: -2,
      chemicalDelta: -4,
      productDelta: 30,
      pollutionDelta: 5.5,
      noiseDbDelta: 11,
      accentHex: '#10B981',
      tier: 3,
    },
    {
      id: 'serraria_industrial',
      code: code++,
      name: 'Serraria de Embalagens',
      category: 'produtos',
      description: 'Prepara caixotes e paletes para transporte de produtos.',
      cost: 24,
      waterDelta: 0,
      powerDelta: -4,
      oilDelta: 0,
      gasolineDelta: 0,
      chemicalDelta: 0,
      productDelta: 8,
      pollutionDelta: 1.2,
      noiseDbDelta: 7,
      accentHex: '#A16207',
      tier: 1,
    }
  );

  // 8. ESTEIRAS E LOGÍSTICA (8 bases × 3 + 1 = 25)
  addTieredSet(
    'logistica',
    [
      { slug: 'esteira_cobre', name: 'Esteira Transportadora', desc: 'Move minérios e produtos entre fábricas.', cost: 6, water: 0, power: 0, oil: 0, gasoline: 0, chemical: 0, product: 1, pollution: 0, noise: 0.6, hex: '#D97706' },
      { slug: 'esteira_titanio', name: 'Esteira de Alta Velocidade', desc: 'Transporte rápido para grandes linhas industriais.', cost: 12, water: 0, power: -1, oil: 0, gasoline: 0, chemical: 0, product: 2, pollution: 0, noise: 1.0, hex: '#38BDF8' },
      { slug: 'ponte_esteira', name: 'Ponte de Esteira', desc: 'Cruza sobre tubos e outras esteiras sem colisão.', cost: 14, water: 0, power: 0, oil: 0, gasoline: 0, chemical: 0, product: 1, pollution: 0, noise: 0.5, hex: '#94A3B8' },
      { slug: 'divisor_carga', name: 'Divisor de Carga', desc: 'Distribui produtos igualmente para 3 saídas.', cost: 10, water: 0, power: 0, oil: 0, gasoline: 0, chemical: 0, product: 1, pollution: 0, noise: 0.8, hex: '#64748B' },
      { slug: 'roteador_carga', name: 'Roteador Logístico', desc: 'Organiza o fluxo contínuo de insumos.', cost: 12, water: 0, power: -1, oil: 0, gasoline: 0, chemical: 0, product: 2, pollution: 0, noise: 0.8, hex: '#475569' },
      { slug: 'armazem_produtos', name: 'Armazém de Produtos', desc: 'Estoca e despacha produção industrial.', cost: 30, water: 0, power: -2, oil: 0, gasoline: 0, chemical: 0, product: 5, pollution: 0.2, noise: 2, hex: '#2563EB' },
      { slug: 'silo_industrial', name: 'Silo Graneleiro', desc: 'Armazenamento vertical de alta densidade.', cost: 26, water: 0, power: -1, oil: 0, gasoline: 0, chemical: 0, product: 4, pollution: 0.2, noise: 1.5, hex: '#CBD5E1' },
      { slug: 'guindaste_patio', name: 'Guindaste de Pátio', desc: 'Movimenta cargas pesadas entre docas.', cost: 40, water: 0, power: -5, oil: 0, gasoline: -1, chemical: 0, product: 7, pollution: 2.0, noise: 6, hex: '#FACC15' },
    ],
    standard3Tiers
  );
  list.push({
    id: 'classificador_inteligente',
    code: code++,
    name: 'Classificador Óptico de Produtos',
    category: 'logistica',
    description: 'Separa produtos defeituosos automaticamente.',
    cost: 18,
    waterDelta: 0,
    powerDelta: -2,
    oilDelta: 0,
    gasolineDelta: 0,
    chemicalDelta: 0,
    productDelta: 3,
    pollutionDelta: 0,
    noiseDbDelta: 1.2,
    accentHex: '#3B82F6',
    tier: 2,
  });

  // 9. CONTROLE AMBIENTAL: ANTI-POLUIÇÃO E BARULHO (10 bases × 2 tiers = 20)
  addTieredSet(
    'ambiental',
    [
      { slug: 'filtro_hepa', name: 'Filtro de Fumaça HEPA', desc: 'Captura fuligem e gases tóxicos das fábricas próximas.', cost: 28, water: -1, power: -4, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -10, noise: 1, hex: '#22C55E' },
      { slug: 'lavador_gases', name: 'Lavador de Gases Químicos', desc: 'Usa água para neutralizar emissões ácidas.', cost: 36, water: -3, power: -5, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -14, noise: 2, hex: '#10B981' },
      { slug: 'barreira_acustica', name: 'Barreira Acústica Industrial', desc: 'Painel absorvedor que reduz drasticamente o barulho em dB.', cost: 20, water: 0, power: 0, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -1, noise: -12, hex: '#0EA5E9' },
      { slug: 'silenciador_escape', name: 'Silenciador de Escape', desc: 'Amortece vibração e ruído de refinarias e geradores.', cost: 24, water: 0, power: -1, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -2, noise: -15, hex: '#38BDF8' },
      { slug: 'muro_vegetal', name: 'Muro Bio-Acústico Vegetal', desc: 'Combina árvores e painéis para absorver ruído e CO2.', cost: 22, water: -1, power: 0, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -6, noise: -9, hex: '#16A34A' },
      { slug: 'captura_carbono', name: 'Torre de Captura de Carbono', desc: 'Reduz fortemente a poluição atmosférica do parque fabril.', cost: 52, water: -2, power: -8, oil: 0, gasoline: 0, chemical: 1, product: 0, pollution: -20, noise: 2, hex: '#14B8A6' },
      { slug: 'purificador_agua', name: 'Purificador de Efluentes', desc: 'Filtra óleo e resíduos químicos antes de devolver ao solo.', cost: 34, water: 4, power: -4, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -11, noise: 1.5, hex: '#06B6D4' },
      { slug: 'biofiltro_florestal', name: 'Biofiltro Florestal', desc: 'Bosque projetado para regenerar o ar da indústria.', cost: 18, water: -1, power: 0, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -8, noise: -5, hex: '#4ADE80' },
      { slug: 'amortecedor_sismico', name: 'Amortecedor Sísmico de Ruído', desc: 'Reduz trepidação de brocas e prensas hidráulicas.', cost: 30, water: 0, power: -2, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0, noise: -16, hex: '#6366F1' },
      { slug: 'catalisador_ar', name: 'Catalisador Atmosférico', desc: 'Limpeza contínua de partículas finas na área industrial.', cost: 44, water: 0, power: -6, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: -16, noise: -3, hex: '#34D399' },
    ],
    [
      { suffix: '', tier: 1, mult: 1 },
      { suffix: ' Pro', tier: 2, mult: 1.6 },
    ]
  );

  // 10. NÚCLEOS, ROBÓTICA E CONTROLE (10 bases × 2 tiers = 20)
  addTieredSet(
    'controle',
    [
      { slug: 'nucleo_central', name: 'Núcleo Central MyIndustry', desc: 'Central de comando inspirada em Mindustry para coordenar sua base.', cost: 80, water: 4, power: 12, oil: 0, gasoline: 0, chemical: 0, product: 4, pollution: 0, noise: 2, hex: '#2563EB' },
      { slug: 'drone_construtor', name: 'Doca de Drone Construtor', desc: 'Agiliza a manutenção e operação automática de máquinas.', cost: 48, water: 0, power: -6, oil: 0, gasoline: 0, chemical: 0, product: 5, pollution: 0.5, noise: 3, hex: '#3B82F6' },
      { slug: 'drone_logistico', name: 'Doca de Drone Logístico', desc: 'Transporta insumos aéreos sem precisar de esteiras.', cost: 52, water: 0, power: -7, oil: 0, gasoline: 0, chemical: 0, product: 7, pollution: 0.5, noise: 3.5, hex: '#60A5FA' },
      { slug: 'radar_recursos', name: 'Radar de Jazidas e Fluxo', desc: 'Mapeia depósitos de petróleo, água e minérios.', cost: 30, water: 0, power: -4, oil: 0, gasoline: 0, chemical: 0, product: 1, pollution: 0, noise: 1, hex: '#0EA5E9' },
      { slug: 'torre_defesa', name: 'Torreta de Segurança', desc: 'Protege o perímetro da planta industrial.', cost: 36, water: 0, power: -5, oil: 0, gasoline: 0, chemical: 0, product: 2, pollution: 0.4, noise: 2.5, hex: '#EF4444' },
      { slug: 'escudo_termico', name: 'Projetor de Escudo Industrial', desc: 'Estabiliza temperatura dos reatores próximos.', cost: 60, water: -2, power: -10, oil: 0, gasoline: 0, chemical: 0, product: 3, pollution: -2, noise: 2, hex: '#38BDF8' },
      { slug: 'lab_pesquisa', name: 'Centro de Pesquisa Tecnológica', desc: 'Aumenta eficiência e valor dos produtos finais.', cost: 58, water: -2, power: -8, oil: 0, gasoline: 0, chemical: -2, product: 12, pollution: 0.8, noise: 2, hex: '#8B5CF6' },
      { slug: 'centro_automacao', name: 'Centro de Automação SCADA', desc: 'Sincroniza válvulas, usinas e refinarias em tempo real.', cost: 64, water: 0, power: -7, oil: 0, gasoline: 0, chemical: 0, product: 10, pollution: 0, noise: 1.5, hex: '#2563EB' },
      { slug: 'farol_sinal', name: 'Farol de Sinalização Industrial', desc: 'Ilumina o pátio industrial à noite e na madrugada.', cost: 14, water: 0, power: -1, oil: 0, gasoline: 0, chemical: 0, product: 0, pollution: 0, noise: 0, hex: '#FACC15' },
      { slug: 'hangar_carga', name: 'Hangar de Exportação', desc: 'Converte produtos manufaturados em RoCoins continuamente.', cost: 75, water: 0, power: -8, oil: 0, gasoline: -2, chemical: 0, product: 18, pollution: 3, noise: 6, hex: '#F59E0B' },
    ],
    [
      { suffix: '', tier: 1, mult: 1 },
      { suffix: ' Avançado', tier: 2, mult: 1.75 },
    ]
  );

  return list;
}

export const MYINDUSTRY_MACHINES: IndustryMachineDef[] = buildCatalog();
