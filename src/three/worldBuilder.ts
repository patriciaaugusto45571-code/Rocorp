import * as THREE from 'three';
import { GameDefinition, MapBiome } from '../types/rocorp';
import {
  createBrickTexture,
  createGrassGroundTexture,
  createRoadAsphaltTexture,
  createStoneTexture,
  createTimberFrameTexture,
  createWoodTexture,
} from './textures';
import { ColliderBox } from './swissMarketBuilder';
import { CollectibleItem, LadderVolume } from './ro2016Builder';
import { buildHumanoidAvatar, RiggedAvatar } from './avatarBuilder';

export interface LowPolyWorldData {
  group: THREE.Group;
  colliders: ColliderBox[];
  ladders: LadderVolume[];
  collectibles: CollectibleItem[];
  npcs: { avatar: RiggedAvatar; angle: number; center: THREE.Vector3; radius: number }[];
  getHeightAt: (x: number, z: number) => number;
  waterLevel: number;
  grassMesh: THREE.InstancedMesh | null;
  grassBaseTransforms: { x: number; y: number; z: number; scale: number; rotY: number }[];
  oceanMesh: THREE.Mesh | null;
  spinningProps: THREE.Object3D[];
}

export function createTerrainHeightFn(biome: MapBiome, seed: number): {
  getHeightAt: (x: number, z: number) => number;
  waterLevel: number;
} {
  const s = seed * 0.73;

  if (biome === 'sky_obby') {
    return {
      waterLevel: -6,
      getHeightAt: (x, z) => {
        const d = Math.hypot(x, z);
        if (d < 14) return 0;
        return -8;
      },
    };
  }

  if (biome === 'alpine_track' || biome === 'zurich_station') {
    return {
      waterLevel: -4,
      getHeightAt: (x, z) => {
        const d = Math.hypot(x, z);
        if (d < 34) return 0;
        const rim = (d - 34) * 0.35;
        return Math.min(18, rim * (0.6 + 0.4 * Math.sin(x * 0.08 + s) * Math.cos(z * 0.08)));
      },
    };
  }

  if (biome === 'swedish_archipelago' || biome === 'pirate_fort') {
    return {
      waterLevel: 0,
      getHeightAt: (x, z) => {
        // Multiple island peaks separated by swimmable ocean channels
        const i1 = Math.max(0, 6.2 - Math.hypot(x, z) * 0.28);
        const i2 = Math.max(0, 5.2 - Math.hypot(x - 32, z + 18) * 0.32);
        const i3 = Math.max(0, 4.8 - Math.hypot(x + 30, z - 20) * 0.32);
        const i4 = Math.max(0, 4.5 - Math.hypot(x - 24, z - 28) * 0.34);
        const h = Math.max(i1, i2, i3, i4) - 1.5;
        return h + Math.sin(x * 0.14 + s) * Math.cos(z * 0.14) * 0.45;
      },
    };
  }

  if (biome === 'norwegian_fjord' || biome === 'fjord_ops') {
    return {
      waterLevel: 0,
      getHeightAt: (x, z) => {
        // Deep water channel down the middle-right, rising coastal cliffs
        const channel = Math.exp(-Math.pow((x - 18) / 14, 2)) * 5.5;
        const hills =
          Math.sin(x * 0.065 + s) * 3.2 +
          Math.cos(z * 0.065 - s) * 3.2 +
          Math.sin((x + z) * 0.04) * 2.5;
        const cliff = Math.max(0, (Math.hypot(x + 18, z) - 14) * 0.16);
        return Math.max(-3.5, 1.4 + hills + cliff - channel);
      },
    };
  }

  if (biome === 'volcano_island') {
    return {
      waterLevel: 0,
      getHeightAt: (x, z) => {
        const d = Math.hypot(x, z);
        if (d > 48) return -2.5;
        const cone = Math.max(0, 22 - d * 0.52);
        const crater = d < 6 ? -(6 - d) * 1.4 : 0;
        return cone + crater - 1.2 + Math.sin(x * 0.18 + s) * 0.6;
      },
    };
  }

  // Rolling Nordic / Swiss / Forest / Farm hills with smooth village center & coastal ocean far out
  return {
    waterLevel: -2.2,
    getHeightAt: (x, z) => {
      const dist = Math.hypot(x, z);
      const flatVillage = dist < 16 ? 0.15 : Math.min(1, (dist - 16) / 18);
      const hill =
        (Math.sin(x * 0.055 + s) * Math.cos(z * 0.055 - s) * 5.2 +
          Math.sin(x * 0.12 - s) * 1.4) *
        flatVillage;
      // Ocean drop-off at distant coast (z > 48 or x > 55)
      const oceanDrop = dist > 56 ? -(dist - 56) * 0.45 : 0;
      return hill + oceanDrop;
    },
  };
}

export function buildLowPolyWorld(game: GameDefinition, seed = 1, maxAniso = 4): LowPolyWorldData {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const ladders: LadderVolume[] = [];
  const collectibles: CollectibleItem[] = [];
  const npcs: { avatar: RiggedAvatar; angle: number; center: THREE.Vector3; radius: number }[] = [];
  const spinningProps: THREE.Object3D[] = [];

  const { getHeightAt, waterLevel } = createTerrainHeightFn(game.biome, seed);

  const addCollider = (cx: number, cz: number, w: number, d: number, maxY: number) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY,
    });
  };

  // Biome visual palette
  const isSnow = game.biome === 'arctic_lab';
  const isVolcano = game.biome === 'volcano_island';
  const isCyber = game.biome === 'cyber_night';
  const isDark = game.biome === 'dark_forest' || game.biome === 'autumn_mansion';

  const groundHex = isSnow
    ? '#E2E8F0'
    : isVolcano
    ? '#44403C'
    : isCyber
    ? '#1E293B'
    : isDark
    ? '#284B2A'
    : '#3F7D3C';
  const groundAccent = isSnow ? '#CBD5E1' : isVolcano ? '#57534E' : isCyber ? '#334155' : '#4E9448';

  // 1. Deformed Low-Poly Terrain Mesh with Vertex/Texture Shading
  const terrainSize = 150;
  const segments = 64;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, getHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: createGrassGroundTexture(groundHex, groundAccent, 24, 24, maxAniso),
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Ocean Water Plane (animated vertices in PlayMode)
  const oceanGeo = new THREE.PlaneGeometry(240, 240, 36, 36);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: isVolcano ? '#EA580C' : '#0284C7',
    emissive: isVolcano ? '#9A3412' : '#000000',
    emissiveIntensity: isVolcano ? 0.45 : 0,
    roughness: 0.2,
    metalness: 0.25,
    transparent: true,
    opacity: 0.84,
    flatShading: true,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = waterLevel;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // 3. Shared Textured Materials for Village Houses, Power Poles, Trees
  const timberMat = new THREE.MeshStandardMaterial({
    map: createTimberFrameTexture('#5C3A21', '#EAE2D0', maxAniso),
    roughness: 0.78,
  });
  const faluRedMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#991B1B', 2, 1, maxAniso),
    roughness: 0.75,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#78350F', 2, 2, maxAniso),
    roughness: 0.8,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: createStoneTexture('#64748B', 2, 2, maxAniso),
    roughness: 0.85,
  });
  const roofSlateMat = new THREE.MeshStandardMaterial({
    map: createBrickTexture('#334155', '#1E293B', 3, 2, maxAniso),
    roughness: 0.7,
  });
  const glowingWinMat = new THREE.MeshStandardMaterial({
    color: '#FEF08A',
    emissive: '#F59E0B',
    emissiveIntensity: 1.2,
  });

  // Helper: Build multi-part Nordic/Swiss/Swedish/Norwegian House
  const placeHouse = (x: number, z: number, rotY: number, style: 'nordic' | 'falu' | 'cyber' | 'manor') => {
    const y = getHeightAt(x, z);
    if (y < waterLevel + 0.4) return;
    const hGroup = new THREE.Group();
    hGroup.position.set(x, y, z);
    hGroup.rotation.y = rotY;

    const wallMat =
      style === 'falu' ? faluRedMat : style === 'cyber' ? stoneMat : style === 'manor' ? stoneMat : timberMat;

    const w = style === 'manor' ? 9 : 6;
    const h = style === 'cyber' ? 11 : style === 'manor' ? 6.5 : 4.2;
    const d = style === 'manor' ? 8 : 5.5;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    hGroup.add(body);

    if (style !== 'cyber') {
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.78, 3.2, 4),
        style === 'falu' ? roofSlateMat : roofSlateMat
      );
      roof.position.y = h + 1.5;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      hGroup.add(roof);
    } else {
      const neonTop = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3),
        new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#2563EB', emissiveIntensity: 1.6 })
      );
      neonTop.position.y = h + 0.18;
      hGroup.add(neonTop);
    }

    // Door & warm glowing windows
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.2), woodMat);
    door.position.set(0, 1.15, d / 2 + 0.05);
    const winL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 0.15), glowingWinMat);
    winL.position.set(-w * 0.28, h * 0.58, d / 2 + 0.05);
    const winR = winL.clone();
    winR.position.x = w * 0.28;
    hGroup.add(door, winL, winR);

    group.add(hGroup);
    addCollider(x, z, w, d, y + h);
  };

  // Helper: Build Power Pole with Crossarm, Insulators & Streetlight (`postes de energia`)
  const polePositions: THREE.Vector3[] = [];
  const placePowerPole = (x: number, z: number) => {
    const y = getHeightAt(x, z);
    if (y < waterLevel + 0.2) return;
    const pGroup = new THREE.Group();
    pGroup.position.set(x, y, z);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 7.5, 6), woodMat);
    pole.position.y = 3.75;
    pole.castShadow = true;
    const crossarm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.18), woodMat);
    crossarm.position.y = 7.0;
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: '#FACC15', emissiveIntensity: 1.4 })
    );
    lamp.position.set(0, 6.2, 0.5);
    pGroup.add(pole, crossarm, lamp);
    group.add(pGroup);
    addCollider(x, z, 0.6, 0.6, y + 7.5);
    polePositions.push(new THREE.Vector3(x, y + 7.0, z));
  };

  // Place houses & power poles according to biome
  if (game.biome !== 'sky_obby') {
    const houseStyle =
      game.biome === 'swedish_archipelago' || game.biome === 'bern_farm' || game.biome === 'norwegian_fjord'
        ? 'falu'
        : game.biome === 'cyber_night'
        ? 'cyber'
        : game.biome === 'autumn_mansion'
        ? 'manor'
        : 'nordic';

    const houseCoords: [number, number, number][] =
      houseStyle === 'manor'
        ? [[0, -14, 0], [-18, -6, 0.8], [18, -6, -0.8]]
        : [
            [-14, -10, 0.3],
            [14, -12, -0.4],
            [-16, 12, 1.2],
            [16, 11, -1.1],
            [0, -20, 0],
            [24, 2, -1.4],
          ];

    houseCoords.forEach(([hx, hz, rot]) => placeHouse(hx, hz, rot, houseStyle));

    const poleCoords: [number, number][] = [
      [-9, -15],
      [-9, -2],
      [-9, 12],
      [9, 12],
      [9, -2],
      [9, -15],
    ];
    poleCoords.forEach(([px, pz]) => placePowerPole(px, pz));

    // Hanging power cables between poles
    const wireMat = new THREE.MeshBasicMaterial({ color: '#0F172A' });
    for (let i = 0; i < polePositions.length - 1; i++) {
      const a = polePositions[i];
      const b = polePositions[i + 1];
      const curve = new THREE.QuadraticBezierCurve3(
        a,
        new THREE.Vector3((a.x + b.x) / 2, Math.min(a.y, b.y) - 0.8, (a.z + b.z) / 2),
        b
      );
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.035, 4, false), wireMat);
      group.add(tube);
    }
  }

  // 4. Biome Signature Landmarks
  if (game.biome === 'alpine_track') {
    const roadMat = new THREE.MeshStandardMaterial({
      map: createRoadAsphaltTexture(1, 18, maxAniso),
      roughness: 0.75,
    });
    const ringTrack = new THREE.Mesh(new THREE.RingGeometry(18, 25, 36), roadMat);
    ringTrack.rotation.x = -Math.PI / 2;
    ringTrack.position.y = 0.04;
    ringTrack.receiveShadow = true;
    group.add(ringTrack);
  }

  if (game.biome === 'bern_farm') {
    // Rotating Windmill
    const millTower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 8, 6), timberMat);
    millTower.position.set(0, getHeightAt(0, -14) + 4, -14);
    group.add(millTower);
    const blades = new THREE.Group();
    blades.position.set(0, getHeightAt(0, -14) + 6.8, -11.9);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.8, 0.12), faluRedMat);
      blade.rotation.z = (b * Math.PI) / 2;
      blade.position.set(Math.sin(blade.rotation.z) * 1.8, Math.cos(blade.rotation.z) * 1.8, 0);
      blades.add(blade);
    }
    group.add(blades);
    spinningProps.push(blades);
  }

  if (game.biome === 'zurich_station') {
    const railMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.8, roughness: 0.3 });
    for (const rz of [-4, 4]) {
      const track = new THREE.Mesh(new THREE.BoxGeometry(70, 0.15, 1.8), railMat);
      track.position.set(0, 0.08, rz);
      group.add(track);
    }
    // Stylized Swiss Low-Poly Train
    const trainGroup = new THREE.Group();
    const loco = new THREE.Mesh(new THREE.BoxGeometry(10, 3.2, 2.6), faluRedMat);
    loco.position.set(-8, 1.8, -4);
    const coach = new THREE.Mesh(new THREE.BoxGeometry(12, 3.0, 2.5), stoneMat);
    coach.position.set(5, 1.7, -4);
    trainGroup.add(loco, coach);
    group.add(trainGroup);
    addCollider(-8, -4, 10, 2.6, 3.5);
    addCollider(5, -4, 12, 2.5, 3.4);
  }

  if (game.biome === 'sky_obby') {
    const platColors = ['#3B82F6', '#06B6D4', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#FACC15'];
    for (let i = 0; i < 7; i++) {
      const px = Math.sin(i * 0.9) * 8;
      const py = 2.0 + i * 2.1;
      const pz = -10 - i * 6.5;
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.9, 4.6),
        new THREE.MeshStandardMaterial({ color: platColors[i], roughness: 0.4 })
      );
      p.position.set(px, py - 0.45, pz);
      p.castShadow = true;
      p.receiveShadow = true;
      group.add(p);
      addCollider(px, pz, 5.2, 4.6, py);
    }
  }

  // 5. Low-Poly Forest Trees (with wind sway metadata via spinning/swaying or grouped)
  if (game.biome !== 'sky_obby') {
    const foliageHex = isSnow ? '#94A3B8' : isVolcano ? '#57534E' : isDark ? '#14532D' : '#15803D';
    const treeFoliageMat = new THREE.MeshStandardMaterial({
      color: foliageHex,
      roughness: 0.8,
      flatShading: true,
    });

    for (let i = 0; i < 42; i++) {
      const angle = i * 2.39996 + seed;
      const rad = 18 + (i % 7) * 5.8;
      const tx = Math.cos(angle) * rad;
      const tz = Math.sin(angle) * rad;
      const ty = getHeightAt(tx, tz);
      if (ty < waterLevel + 0.3) continue;

      const treeGroup = new THREE.Group();
      treeGroup.position.set(tx, ty, tz);
      const scale = 0.85 + (i % 4) * 0.18;
      treeGroup.scale.setScalar(scale);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.6, 5), woodMat);
      trunk.position.y = 1.3;
      trunk.castShadow = true;
      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.0, 6), treeFoliageMat);
      cone1.position.y = 3.2;
      cone1.castShadow = true;
      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.5, 6), treeFoliageMat);
      cone2.position.y = 4.7;
      cone2.castShadow = true;

      treeGroup.add(trunk, cone1, cone2);
      group.add(treeGroup);
      addCollider(tx, tz, 0.9, 0.9, ty + 4);
    }
  }

  // 6. Instanced Wind-Swaying Grass Blades ("as gramas se movem ao ter vento")
  let grassMesh: THREE.InstancedMesh | null = null;
  const grassBaseTransforms: { x: number; y: number; z: number; scale: number; rotY: number }[] = [];

  if (!isCyber && !isVolcano && game.biome !== 'sky_obby') {
    const bladeCount = 520;
    const bladeGeo = new THREE.ConeGeometry(0.14, 0.72, 3);
    bladeGeo.translate(0, 0.36, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: isSnow ? '#CBD5E1' : isDark ? '#1E3A2F' : '#4ADE80',
      roughness: 0.85,
      flatShading: true,
    });
    grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
    grassMesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;

    for (let i = 0; i < bladeCount * 2 && placed < bladeCount; i++) {
      const gx = (Math.sin(i * 12.9898 + seed) * 43758.5453 % 1) * 42;
      const gz = (Math.cos(i * 78.233 + seed) * 19341.123 % 1) * 42;
      const gy = getHeightAt(gx, gz);
      if (gy < waterLevel + 0.25) continue;

      const sc = 0.75 + (placed % 5) * 0.14;
      const ry = (placed * 1.1) % (Math.PI * 2);
      grassBaseTransforms.push({ x: gx, y: gy, z: gz, scale: sc, rotY: ry });

      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(placed, dummy.matrix);

      color.setHex(isSnow ? 0xcbd5e1 : placed % 3 === 0 ? 0x22c55e : placed % 3 === 1 ? 0x4ade80 : 0x16a34a);
      grassMesh.setColorAt(placed, color);
      placed++;
    }
    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    grassMesh.computeBoundingSphere();
    group.add(grassMesh);
  }

  // 7. Interactive Rule-Specific Targets / Collectibles
  const targetColorHex =
    game.ruleType === 'survival_crystals' || game.ruleType === 'hack'
      ? '#38BDF8'
      : game.ruleType === 'harvest'
      ? '#F97316'
      : game.ruleType === 'arena'
      ? '#EF4444'
      : game.ruleType === 'rescue'
      ? '#F43F5E'
      : '#FACC15';

  const targetMat = new THREE.MeshStandardMaterial({
    color: targetColorHex,
    emissive: targetColorHex,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.6,
  });

  const count = Math.max(5, game.targetCount);
  for (let i = 0; i < count; i++) {
    let tx = 0;
    let ty = 1;
    let tz = 0;

    if (game.biome === 'sky_obby') {
      tx = Math.sin(i * 0.9) * 8;
      ty = 3.0 + i * 2.1;
      tz = -10 - i * 6.5;
    } else if (game.biome === 'alpine_track') {
      const a = (i / count) * Math.PI * 2;
      tx = Math.cos(a) * 21.5;
      tz = Math.sin(a) * 21.5;
      ty = getHeightAt(tx, tz) + 1.2;
    } else if (game.ruleType === 'rescue') {
      const a = (i / count) * Math.PI * 2 + 0.5;
      tx = Math.cos(a) * 20;
      tz = Math.sin(a) * 20;
      ty = Math.max(waterLevel + 0.6, getHeightAt(tx, tz) + 1.0);
    } else {
      const a = (i / count) * Math.PI * 2 + seed * 0.3;
      const r = 10 + (i % 3) * 8;
      tx = Math.cos(a) * r;
      tz = Math.sin(a) * r;
      ty = Math.max(waterLevel + 0.8, getHeightAt(tx, tz) + 1.1);
    }

    const itemGroup = new THREE.Group();
    if (game.ruleType === 'race') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.25, 8, 18), targetMat);
      itemGroup.add(ring);
      ty += 1.4;
    } else if (game.ruleType === 'arena') {
      const dummySentinel = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), targetMat);
      itemGroup.add(dummySentinel);
    } else {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), targetMat);
      itemGroup.add(gem);
    }
    itemGroup.position.set(tx, ty, tz);
    group.add(itemGroup);

    collectibles.push({
      id: `obj_${i}`,
      mesh: itemGroup,
      position: new THREE.Vector3(tx, ty, tz),
      collected: false,
      label: `Objetivo #${i + 1}`,
    });
  }

  // 8. Ambient Multiplayer NPCs roaming the village/map
  const npcDefs: { gender: 'Masculino' | 'Feminino'; outfit: 'viking_couro' | 'jaqueta_alpina' | 'rocorp_azul'; radius: number }[] = [
    { gender: 'Masculino', outfit: 'viking_couro', radius: 9 },
    { gender: 'Feminino', outfit: 'jaqueta_alpina', radius: 13 },
    { gender: 'Masculino', outfit: 'rocorp_azul', radius: 16 },
  ];
  npcDefs.forEach((nd, i) => {
    const rig = buildHumanoidAvatar({
      gender: nd.gender,
      skinColor: i % 2 === 0 ? '#F3C6A5' : '#D89E72',
      hairColor: '#2B1F1A',
      hairStyle: nd.gender === 'Feminino' ? 'longo' : 'curto',
      hat: i === 0 ? 'capacete_nordico' : 'bone_rocorp',
      outfit: nd.outfit,
      accessory: 'mochila',
      pantsColor: '#1E293B',
    });
    group.add(rig.root);
    npcs.push({
      avatar: rig,
      angle: i * 2.0,
      center: new THREE.Vector3(0, 0, 0),
      radius: nd.radius,
    });
  });

  return {
    group,
    colliders,
    ladders,
    collectibles,
    npcs,
    getHeightAt,
    waterLevel,
    grassMesh,
    grassBaseTransforms,
    oceanMesh,
    spinningProps,
  };
}
