import * as THREE from 'three';
import {
  StudioAssetCategory,
  StudioObjectBehavior,
  StudioPlacedObject,
  StudioProjectData,
  StudioTerrainStyle,
} from '../types/rocorp';
import { createGrassGroundTexture, createStoneTexture, createTimberFrameTexture, createWoodTexture } from './textures';
import { buildHumanoidAvatar, RiggedAvatar } from './avatarBuilder';

export interface StudioAssetDef {
  id: string;
  name: string;
  category: StudioAssetCategory;
  defaultColor: string;
  defaultBehavior: StudioObjectBehavior;
  shapeKind:
    | 'pine'
    | 'oak'
    | 'path'
    | 'dock'
    | 'chest'
    | 'knight'
    | 'explorer'
    | 'boat'
    | 'ruin'
    | 'rock'
    | 'amphora'
    | 'house'
    | 'tower'
    | 'coin'
    | 'crystal'
    | 'tent'
    | 'lamp'
    | 'platform'
    | 'fence'
    | 'campfire'
    | 'bridge'
    | 'flag';
}

export const STUDIO_TOOLBOX_ASSETS: StudioAssetDef[] = [
  { id: 'pinheiro', name: 'Pinheiro Alpino', category: 'natureza', defaultColor: '#2E7D32', defaultBehavior: 'solid', shapeKind: 'pine' },
  { id: 'arvore_copada', name: 'Árvore Copada', category: 'natureza', defaultColor: '#65A30D', defaultBehavior: 'solid', shapeKind: 'oak' },
  { id: 'caminho_terra', name: 'Caminho de Terra', category: 'terreno', defaultColor: '#854D0E', defaultBehavior: 'decor', shapeKind: 'path' },
  { id: 'trapiche_madeira', name: 'Trapiche de Madeira', category: 'construcoes', defaultColor: '#92400E', defaultBehavior: 'platform', shapeKind: 'dock' },
  { id: 'bau_tesouro', name: 'Baú do Tesouro', category: 'objetos', defaultColor: '#D97706', defaultBehavior: 'collectible', shapeKind: 'chest' },
  { id: 'cavaleiro', name: 'Cavaleiro Low-Poly', category: 'personagens', defaultColor: '#334155', defaultBehavior: 'npc', shapeKind: 'knight' },
  { id: 'explorador', name: 'Explorador NPC', category: 'personagens', defaultColor: '#2563EB', defaultBehavior: 'npc', shapeKind: 'explorer' },
  { id: 'barco_vela', name: 'Barco a Vela', category: 'objetos', defaultColor: '#B45309', defaultBehavior: 'solid', shapeKind: 'boat' },
  { id: 'ruina_pedra', name: 'Marco / Ruína', category: 'construcoes', defaultColor: '#94A3B8', defaultBehavior: 'solid', shapeKind: 'ruin' },
  { id: 'rocha_lowpoly', name: 'Rocha Low-Poly', category: 'natureza', defaultColor: '#64748B', defaultBehavior: 'solid', shapeKind: 'rock' },
  { id: 'anfora_barril', name: 'Ânfora / Barril', category: 'objetos', defaultColor: '#A16207', defaultBehavior: 'decor', shapeKind: 'amphora' },
  { id: 'casa_nordica', name: 'Casa Nórdica', category: 'construcoes', defaultColor: '#B91C1C', defaultBehavior: 'solid', shapeKind: 'house' },
  { id: 'torre_pedra', name: 'Torre de Vigia', category: 'construcoes', defaultColor: '#78716C', defaultBehavior: 'solid', shapeKind: 'tower' },
  { id: 'moeda_ouro', name: 'Moeda Dourada', category: 'objetos', defaultColor: '#FACC15', defaultBehavior: 'collectible', shapeKind: 'coin' },
  { id: 'cristal_energia', name: 'Cristal Brilhante', category: 'objetos', defaultColor: '#38BDF8', defaultBehavior: 'collectible', shapeKind: 'crystal' },
  { id: 'tenda_feira', name: 'Tenda de Vila', category: 'construcoes', defaultColor: '#EA580C', defaultBehavior: 'solid', shapeKind: 'tent' },
  { id: 'poste_luz', name: 'Poste de Luz', category: 'objetos', defaultColor: '#334155', defaultBehavior: 'solid', shapeKind: 'lamp' },
  { id: 'plataforma_pedra', name: 'Plataforma Low-Poly', category: 'terreno', defaultColor: '#475569', defaultBehavior: 'platform', shapeKind: 'platform' },
  { id: 'cerca_madeira', name: 'Cerca de Madeira', category: 'construcoes', defaultColor: '#78350F', defaultBehavior: 'solid', shapeKind: 'fence' },
  { id: 'fogueira', name: 'Fogueira', category: 'objetos', defaultColor: '#F97316', defaultBehavior: 'decor', shapeKind: 'campfire' },
  { id: 'ponte_pedra', name: 'Ponte de Pedra', category: 'terreno', defaultColor: '#9CA3AF', defaultBehavior: 'platform', shapeKind: 'bridge' },
  { id: 'bandeira_vitoria', name: 'Bandeira Objetivo', category: 'objetos', defaultColor: '#10B981', defaultBehavior: 'goal', shapeKind: 'flag' },
];

export interface StudioTerrainData {
  group: THREE.Group;
  groundMesh: THREE.Mesh;
  waterMesh: THREE.Mesh | null;
  waterLevel: number;
  getHeightAt: (x: number, z: number) => number;
}

export function buildStudioTerrain(
  terrainStyle: StudioTerrainStyle,
  maxAniso = 4
): StudioTerrainData {
  const group = new THREE.Group();
  const waterLevel = terrainStyle === 'island' ? 0 : -12;

  const getHeightAt = (x: number, z: number): number => {
    const d = Math.hypot(x, z);
    if (terrainStyle === 'island') {
      if (d > 26) return -1.8;
      const hill = Math.max(0, 1 - d / 24);
      const bump = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.7;
      return hill * 4.2 + bump * hill;
    }
    if (terrainStyle === 'alps') {
      const ridge = Math.sin(x * 0.09) * Math.cos(z * 0.08) * 3.5;
      const bowl = Math.max(0, (d - 16) * 0.18);
      return Math.max(0, ridge + bowl);
    }
    if (terrainStyle === 'plains') {
      return Math.sin(x * 0.08) * Math.cos(z * 0.09) * 0.9;
    }
    return 0;
  };

  // Sculpted low-poly terrain mesh
  const geo = new THREE.PlaneGeometry(110, 110, 44, 44);
  geo.rotateX(-Math.PI / 2);
  const posAttr = geo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color('#65A30D');
  const cHill = new THREE.Color('#4D7C0F');
  const cSand = new THREE.Color('#FDE047');
  const cSnow = new THREE.Color('#E2E8F0');
  const cFlat = new THREE.Color('#4B8E44');

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getHeightAt(x, z);
    posAttr.setY(i, y);

    let col = cFlat;
    if (terrainStyle === 'island') {
      col = y < 0.35 ? cSand : y > 2.8 ? cHill : cGrass;
    } else if (terrainStyle === 'alps') {
      col = y > 4.2 ? cSnow : y > 1.5 ? cHill : cGrass;
    } else if (terrainStyle === 'plains') {
      col = y > 0.4 ? cGrass : cHill;
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const groundTex =
    terrainStyle === 'flat'
      ? createStoneTexture('#64748B', 16, 16, maxAniso)
      : createGrassGroundTexture('#7CB342', '#8BC34A', 18, 18, maxAniso);

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    vertexColors: terrainStyle !== 'flat',
    roughness: 0.88,
    flatShading: terrainStyle !== 'flat',
  });
  const groundMesh = new THREE.Mesh(geo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  let waterMesh: THREE.Mesh | null = null;
  if (terrainStyle === 'island') {
    waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240, 24, 24),
      new THREE.MeshStandardMaterial({
        color: '#2DD4BF',
        roughness: 0.2,
        metalness: 0.15,
        transparent: true,
        opacity: 0.86,
      })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = waterLevel;
    waterMesh.receiveShadow = true;
    group.add(waterMesh);
  }

  return { group, groundMesh, waterMesh, waterLevel, getHeightAt };
}

export function buildStudioAssetMesh(
  obj: StudioPlacedObject,
  maxAniso = 4
): { group: THREE.Group; npcRig?: RiggedAvatar } {
  const def = STUDIO_TOOLBOX_ASSETS.find((a) => a.id === obj.assetId) ?? STUDIO_TOOLBOX_ASSETS[0];
  const group = new THREE.Group();
  const accentMat = new THREE.MeshStandardMaterial({
    color: obj.colorHex || def.defaultColor,
    roughness: 0.65,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#8B5A2B', 1, 1, maxAniso),
    roughness: 0.85,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: createStoneTexture('#78716C', 2, 2, maxAniso),
    roughness: 0.88,
    flatShading: true,
  });

  let npcRig: RiggedAvatar | undefined;

  switch (def.shapeKind) {
    case 'pine': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.5, 6), woodMat);
      trunk.position.y = 0.75;
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.2, 6), accentMat);
      c1.position.y = 2.1;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.8, 6), accentMat);
      c2.position.y = 3.2;
      c2.castShadow = true;
      group.add(trunk, c1, c2);
      break;
    }
    case 'oak': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.6, 6), woodMat);
      trunk.position.y = 0.8;
      trunk.castShadow = true;
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), accentMat);
      crown1.position.y = 2.4;
      crown1.castShadow = true;
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), accentMat);
      crown2.position.set(0.65, 2.1, 0.3);
      crown2.castShadow = true;
      group.add(trunk, crown1, crown2);
      break;
    }
    case 'path': {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 4.4), accentMat);
      slab.position.y = 0.07;
      slab.receiveShadow = true;
      group.add(slab);
      break;
    }
    case 'dock': {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.28, 5.4),
        new THREE.MeshStandardMaterial({ map: createWoodTexture(obj.colorHex || '#92400E', 2, 2, maxAniso), roughness: 0.8 })
      );
      deck.position.y = 0.65;
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);
      for (const px of [-1.05, 1.05]) {
        for (const pz of [-2.2, 0, 2.2]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.6, 6), woodMat);
          post.position.set(px, 0.15, pz);
          group.add(post);
        }
      }
      break;
    }
    case 'chest': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.72, 0.9), accentMat);
      base.position.y = 0.36;
      base.castShadow = true;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.32, 8, 1, false, 0, Math.PI), accentMat);
      lid.rotation.z = Math.PI / 2;
      lid.position.y = 0.72;
      const goldTrim = new THREE.Mesh(
        new THREE.BoxGeometry(1.34, 0.16, 0.94),
        new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3, metalness: 0.7 })
      );
      goldTrim.position.y = 0.7;
      group.add(base, lid, goldTrim);
      break;
    }
    case 'knight':
    case 'explorer': {
      npcRig = buildHumanoidAvatar({
        gender: 'Masculino',
        skinColor: def.shapeKind === 'knight' ? '#94A3B8' : '#F3C6A5',
        hairColor: '#1E293B',
        hairStyle: 'curto',
        hat: def.shapeKind === 'knight' ? 'capacete_nordico' : 'bone_rocorp',
        outfit: def.shapeKind === 'knight' ? 'viking_couro' : 'jaqueta_alpina',
        accessory: def.shapeKind === 'knight' ? 'capa_real' : 'mochila',
        pantsColor: obj.colorHex || '#1E293B',
      });
      group.add(npcRig.root);
      break;
    }
    case 'boat': {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 4.4), accentMat);
      hull.position.y = 0.42;
      hull.castShadow = true;
      const prow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.4, 4), accentMat);
      prow.rotation.x = Math.PI / 2;
      prow.rotation.y = Math.PI / 4;
      prow.position.set(0, 0.45, 2.7);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 6), woodMat);
      mast.position.set(0, 2.4, 0.2);
      const sail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 2.5, 2.2),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.7 })
      );
      sail.position.set(0, 2.7, -0.6);
      sail.castShadow = true;
      group.add(hull, prow, mast, sail);
      break;
    }
    case 'ruin': {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.38, 1.1), accentMat);
      plinth.position.y = 0.19;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.8, 0.4), accentMat);
      pillar.position.y = 1.1;
      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.38, 0.42), accentMat);
      crossArm.position.y = 1.45;
      group.add(plinth, pillar, crossArm);
      break;
    }
    case 'rock': {
      const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), accentMat);
      r1.position.y = 0.72;
      r1.scale.set(1.2, 0.85, 1);
      r1.castShadow = true;
      group.add(r1);
      break;
    }
    case 'amphora': {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.1, 8), accentMat);
      body.position.y = 0.55;
      body.castShadow = true;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.35, 8), accentMat);
      neck.position.y = 1.2;
      group.add(body, neck);
      break;
    }
    case 'house': {
      const walls = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 2.6, 3.6),
        new THREE.MeshStandardMaterial({ map: createTimberFrameTexture('#5C3A21', '#EFE8D8', maxAniso), roughness: 0.85 })
      );
      walls.position.y = 1.3;
      walls.castShadow = true;
      walls.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 2.1, 4), accentMat);
      roof.position.y = 3.6;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.6, 0.16), woodMat);
      door.position.set(0, 0.8, 1.82);
      group.add(walls, roof, door);
      break;
    }
    case 'tower': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.55, 5.2, 6), stoneMat);
      shaft.position.y = 2.6;
      shaft.castShadow = true;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.45, 0.9, 6), accentMat);
      top.position.y = 5.4;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.9, 6), accentMat);
      spire.position.y = 6.7;
      group.add(shaft, top, spire);
      break;
    }
    case 'coin': {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 0.18, 12),
        new THREE.MeshStandardMaterial({ color: obj.colorHex || '#FACC15', emissive: '#CA8A04', emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.25 })
      );
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.95;
      disc.castShadow = true;
      group.add(disc);
      break;
    }
    case 'crystal': {
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.85, 0),
        new THREE.MeshStandardMaterial({ color: obj.colorHex || '#38BDF8', emissive: obj.colorHex || '#38BDF8', emissiveIntensity: 0.45, roughness: 0.2, flatShading: true })
      );
      gem.position.y = 1.1;
      gem.scale.set(0.85, 1.35, 0.85);
      gem.castShadow = true;
      group.add(gem);
      break;
    }
    case 'tent': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 1.8, 6), accentMat);
      base.position.y = 0.9;
      const top = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.5, 6), new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.8 }));
      top.position.y = 2.55;
      group.add(base, top);
      break;
    }
    case 'lamp': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 3.8, 6), accentMat);
      pole.position.y = 1.9;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 6),
        new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: '#FACC15', emissiveIntensity: 1.1 })
      );
      bulb.position.y = 3.9;
      group.add(pole, bulb);
      break;
    }
    case 'platform': {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.6, 3.5), accentMat);
      plat.position.y = 0.3;
      plat.castShadow = true;
      plat.receiveShadow = true;
      group.add(plat);
      break;
    }
    case 'fence': {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 0.22), accentMat);
      p1.position.set(-1.1, 0.55, 0);
      const p2 = p1.clone();
      p2.position.x = 1.1;
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.12), accentMat);
      rail1.position.set(0, 0.85, 0);
      const rail2 = rail1.clone();
      rail2.position.y = 0.45;
      group.add(p1, p2, rail1, rail2);
      break;
    }
    case 'campfire': {
      for (let i = 0; i < 6; i++) {
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
        const a = (i / 6) * Math.PI * 2;
        st.position.set(Math.cos(a) * 0.65, 0.15, Math.sin(a) * 0.65);
        group.add(st);
      }
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 1.0, 5),
        new THREE.MeshStandardMaterial({ color: obj.colorHex || '#F97316', emissive: '#EA580C', emissiveIntensity: 1 })
      );
      flame.position.y = 0.52;
      group.add(flame);
      break;
    }
    case 'bridge': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.35, 6.2), accentMat);
      deck.position.y = 0.9;
      deck.castShadow = true;
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.75, 6.2), stoneMat);
      railL.position.set(-1.4, 1.35, 0);
      const railR = railL.clone();
      railR.position.x = 1.4;
      group.add(deck, railL, railR);
      break;
    }
    case 'flag': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 6), stoneMat);
      pole.position.y = 2.1;
      const banner = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.08), accentMat);
      banner.position.set(0.7, 3.6, 0);
      group.add(pole, banner);
      break;
    }
  }

  group.position.set(obj.pos[0], obj.pos[1], obj.pos[2]);
  group.rotation.set(obj.rot[0], obj.rot[1], obj.rot[2]);
  group.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
  group.userData.studioObjectId = obj.id;
  group.traverse((child) => {
    child.userData.studioObjectId = obj.id;
  });

  return { group, npcRig };
}

export function createDefaultStudioProject(creatorName: string): StudioProjectData {
  return {
    projectId: `proj-${Date.now()}`,
    title: 'Ilha Low-Poly do Studio',
    description: `Mapa 3D low-poly criado por ${creatorName} no Rocorp Studio com lógica de script e chat configurável.`,
    irla: 'Livre',
    terrainStyle: 'island',
    defaultTime: 'day',
    defaultRain: false,
    defaultSkyboxUrl: '',
    defaultMusicTrack: 'nordic_ambient',
    updatedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    chatConfig: {
      enabled: true,
      channelName: 'Chat da Ilha',
      welcomeMessage: 'Bem-vindo ao meu jogo criado no Rocorp Studio! Colete os tesouros da ilha.',
      allowAiReplies: true,
      npcNames: ['Lukas_Zurich', 'Clara_Studio', 'Sven_Nord'],
    },
    scriptRules: [
      {
        id: 'rule-default-win',
        name: 'Vitória por Pontuação',
        repeat: true,
        variable: 'pontos',
        compareValue: 3,
        activeBranch: 'Maior',
        action: 'win',
        actionValue: 'Parabéns! Você venceu o desafio do mapa!',
      },
      {
        id: 'rule-coins-bonus',
        name: 'Bônus ao Coletar Moedas',
        repeat: false,
        variable: 'objetos',
        compareValue: 2,
        activeBranch: 'Igual',
        action: 'reward_coins',
        actionValue: '25',
      },
    ],
    objects: [
      {
        id: 'obj-dock-1',
        assetId: 'trapiche_madeira',
        name: 'Trapiche do Porto',
        pos: [4, -0.35, 16],
        rot: [0, 0.25, 0],
        scale: [1, 1, 1],
        colorHex: '#92400E',
        behavior: 'platform',
      },
      {
        id: 'obj-boat-1',
        assetId: 'barco_vela',
        name: 'Barco a Vela',
        pos: [6.8, -0.25, 20.5],
        rot: [0, 0.65, 0],
        scale: [1, 1, 1],
        colorHex: '#B45309',
        behavior: 'solid',
      },
      {
        id: 'obj-path-1',
        assetId: 'caminho_terra',
        name: 'Trilha Sul',
        pos: [2.2, 0.8, 11.2],
        rot: [0, 0.2, 0],
        scale: [1, 1, 1],
        colorHex: '#854D0E',
        behavior: 'decor',
      },
      {
        id: 'obj-house-1',
        assetId: 'casa_nordica',
        name: 'Cabana da Ilha',
        pos: [-3.5, 3.2, -3.5],
        rot: [0, 0.4, 0],
        scale: [1, 1, 1],
        colorHex: '#DC2626',
        behavior: 'solid',
      },
      {
        id: 'obj-pine-1',
        assetId: 'pinheiro',
        name: 'Pinheiro Norte',
        pos: [-8.5, 2.4, -7],
        rot: [0, 0, 0],
        scale: [1.1, 1.1, 1.1],
        colorHex: '#2E7D32',
        behavior: 'solid',
      },
      {
        id: 'obj-oak-1',
        assetId: 'arvore_copada',
        name: 'Árvore da Colina',
        pos: [6.5, 2.7, -5.2],
        rot: [0, 0.7, 0],
        scale: [1, 1, 1],
        colorHex: '#65A30D',
        behavior: 'solid',
      },
      {
        id: 'obj-chest-1',
        assetId: 'bau_tesouro',
        name: 'Baú do Tesouro',
        pos: [0.5, 3.8, -0.5],
        rot: [0, 0.2, 0],
        scale: [1, 1, 1],
        colorHex: '#D97706',
        behavior: 'collectible',
      },
      {
        id: 'obj-coin-1',
        assetId: 'moeda_ouro',
        name: 'Moeda do Porto',
        pos: [3.6, 0.6, 15.5],
        rot: [0, 0, 0],
        scale: [1, 1, 1],
        colorHex: '#FACC15',
        behavior: 'collectible',
      },
      {
        id: 'obj-crystal-1',
        assetId: 'cristal_energia',
        name: 'Cristal da Colina',
        pos: [-6.2, 2.9, 2.4],
        rot: [0, 0, 0],
        scale: [1, 1, 1],
        colorHex: '#38BDF8',
        behavior: 'collectible',
      },
      {
        id: 'obj-npc-1',
        assetId: 'explorador',
        name: 'Guia da Ilha',
        pos: [2.4, 2.6, 6.2],
        rot: [0, 0.3, 0],
        scale: [1, 1, 1],
        colorHex: '#2563EB',
        behavior: 'npc',
      },
      {
        id: 'obj-flag-1',
        assetId: 'bandeira_vitoria',
        name: 'Bandeira Final',
        pos: [0, 4.0, -7.5],
        rot: [0, 0, 0],
        scale: [1, 1, 1],
        colorHex: '#10B981',
        behavior: 'goal',
      },
    ],
  };
}
