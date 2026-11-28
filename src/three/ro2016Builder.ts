import * as THREE from 'three';
import { createStudTexture } from './textures';
import { buildHumanoidAvatar, RiggedAvatar } from './avatarBuilder';
import { ColliderBox } from './swissMarketBuilder';

export interface LadderVolume {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface CollectibleItem {
  id: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  collected: boolean;
  label: string;
}

export interface RO2016SceneData {
  group: THREE.Group;
  colliders: ColliderBox[];
  ladders: LadderVolume[];
  collectibles: CollectibleItem[];
  npcs: { avatar: RiggedAvatar; angle: number; center: THREE.Vector3; radius: number }[];
  placedBricksGroup: THREE.Group;
  smokeCubes: THREE.Mesh[];
}

export function buildRO2016World(seed = 1, maxAniso = 4): RO2016SceneData {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const ladders: LadderVolume[] = [];
  const collectibles: CollectibleItem[] = [];
  const npcs: { avatar: RiggedAvatar; angle: number; center: THREE.Vector3; radius: number }[] = [];
  const smokeCubes: THREE.Mesh[] = [];

  const addBoxCollider = (cx: number, cz: number, w: number, d: number, maxY: number) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY,
    });
  };

  // 1. Classic 2016 Studded Green Baseplate
  const baseplateTex = createStudTexture('#2EA043', 48, 48, maxAniso);
  const baseplateMat = new THREE.MeshStandardMaterial({
    map: baseplateTex,
    roughness: 0.42,
    metalness: 0.04,
  });
  const baseplate = new THREE.Mesh(new THREE.BoxGeometry(120, 1, 120), baseplateMat);
  baseplate.position.y = -0.5;
  baseplate.receiveShadow = true;
  group.add(baseplate);

  // Classic gray studded stone paths
  const pathTex = createStudTexture('#94A3B8', 2, 16, maxAniso);
  const pathMat = new THREE.MeshStandardMaterial({ map: pathTex, roughness: 0.45 });
  const pathCross1 = new THREE.Mesh(new THREE.BoxGeometry(4, 0.12, 60), pathMat);
  pathCross1.position.set(0, 0.06, 0);
  pathCross1.receiveShadow = true;
  const pathCross2 = new THREE.Mesh(new THREE.BoxGeometry(60, 0.12, 4), pathMat);
  pathCross2.position.set(0, 0.06, 0);
  pathCross2.receiveShadow = true;
  group.add(pathCross1, pathCross2);

  // 2. Classic 2016 SpawnLocation Pad
  const spawnMat = new THREE.MeshStandardMaterial({
    map: createStudTexture('#64748B', 3, 3, maxAniso),
    roughness: 0.35,
  });
  const spawnPad = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 5), spawnMat);
  spawnPad.position.set(0, 0.15, 10);
  spawnPad.receiveShadow = true;
  group.add(spawnPad);

  const starMat = new THREE.MeshStandardMaterial({ color: '#FACC15', emissive: '#EAB308', emissiveIntensity: 0.4 });
  const starBar1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 0.7), starMat);
  starBar1.position.set(0, 0.32, 10);
  const starBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 2.8), starMat);
  starBar2.position.set(0, 0.32, 10);
  group.add(starBar1, starBar2);

  // 3. Classic Happy Home in Robloxia (x = 14, z = -10)
  const houseBlue = new THREE.MeshStandardMaterial({ map: createStudTexture('#60A5FA', 4, 3, maxAniso), roughness: 0.4 });
  const roofRed = new THREE.MeshStandardMaterial({ map: createStudTexture('#DC2626', 4, 2, maxAniso), roughness: 0.38 });

  const houseBase = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 8), houseBlue);
  houseBase.position.set(14, 3, -10);
  houseBase.castShadow = true;
  houseBase.receiveShadow = true;
  group.add(houseBase);
  addBoxCollider(14, -10, 10, 8, 6);

  // Stepped classic brick pitched roof
  for (let step = 0; step < 4; step++) {
    const rw = 10.6 - step * 1.4;
    const rd = 8.6 - step * 1.2;
    const layer = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.9, rd), roofRed);
    layer.position.set(14, 6.45 + step * 0.9, -10);
    layer.castShadow = true;
    group.add(layer);
  }

  // Yellow door & windows
  const doorMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.4 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 0.2), doorMat);
  door.position.set(14, 1.8, -5.95);
  const winMat = new THREE.MeshStandardMaterial({ color: '#E0F2FE', roughness: 0.1, metalness: 0.3 });
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.2), winMat);
  win1.position.set(11, 3.4, -5.95);
  const win2 = win1.clone();
  win2.position.x = 17;
  group.add(door, win1, win2);

  // Chimney with animated blocky smoke
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 1.4), spawnMat);
  chimney.position.set(16.8, 9.2, -11.2);
  group.add(chimney);
  for (let s = 0; s < 4; s++) {
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.9, 0.9),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', transparent: true, opacity: 0.72 })
    );
    cube.position.set(16.8, 11 + s * 1.3, -11.2);
    group.add(cube);
    smokeCubes.push(cube);
  }

  // 4. Classic Red & Blue Watchtower with Climbable Yellow Ladder (x = -14, z = -10)
  const towerRed = new THREE.MeshStandardMaterial({ map: createStudTexture('#EF4444', 3, 4, maxAniso), roughness: 0.4 });
  const towerBlue = new THREE.MeshStandardMaterial({ map: createStudTexture('#2563EB', 3, 1, maxAniso), roughness: 0.4 });

  const towerBody = new THREE.Mesh(new THREE.BoxGeometry(6, 10, 6), towerRed);
  towerBody.position.set(-14, 5, -10);
  towerBody.castShadow = true;
  group.add(towerBody);
  addBoxCollider(-14, -10, 6, 6, 10);

  const towerBalcony = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 8), towerBlue);
  towerBalcony.position.set(-14, 10.6, -10);
  towerBalcony.castShadow = true;
  group.add(towerBalcony);

  const towerRoof = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.2, 6.5), towerBlue);
  towerRoof.position.set(-14, 14.5, -10);
  group.add(towerRoof);

  // 4 corner pillars on top of watchtower
  for (const [px, pz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.2, 0.8), towerRed);
    pillar.position.set(-14 + px, 12.6, -10 + pz);
    group.add(pillar);
  }

  // Climbable Yellow Ladder on front of tower
  const ladderMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.45 });
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 10.8, 0.18), ladderMat);
  railL.position.set(-14.6, 5.4, -6.8);
  const railR = railL.clone();
  railR.position.x = -13.4;
  group.add(railL, railR);
  for (let ry = 0.8; ry <= 10.4; ry += 0.9) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 0.16), ladderMat);
    rung.position.set(-14, ry, -6.8);
    group.add(rung);
  }
  ladders.push({ minX: -15.3, maxX: -12.7, minZ: -7.5, maxZ: -6.0, maxY: 11.4 });

  // 5. Classic 2016 Obby Course (z = -24 to -44)
  const obbyColors = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899'];
  for (let i = 0; i < 6; i++) {
    const px = ((i + seed) % 2 === 0 ? -4 : 4) * (i % 3 === 0 ? 0.5 : 1);
    const py = 1.4 + i * 1.4;
    const pz = -20 - i * 4.8;
    const plat = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.8, 3.6),
      new THREE.MeshStandardMaterial({ map: createStudTexture(obbyColors[i], 2, 2, maxAniso), roughness: 0.38 })
    );
    plat.position.set(px, py - 0.4, pz);
    plat.castShadow = true;
    plat.receiveShadow = true;
    group.add(plat);
    addBoxCollider(px, pz, 4.2, 3.6, py);
  }

  // 6. Classic Blocky Brick Fountain at Center (0, 0, 0)
  const fountainBase = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.9, 6.4), spawnMat);
  fountainBase.position.set(0, 0.45, 0);
  group.add(fountainBase);
  addBoxCollider(0, 0, 6.4, 6.4, 1.0);

  const water = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.25, 5.2),
    new THREE.MeshStandardMaterial({ color: '#38BDF8', transparent: true, opacity: 0.78, roughness: 0.15 })
  );
  water.position.set(0, 0.82, 0);
  const spire = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.0, 1.4), spawnMat);
  spire.position.set(0, 1.9, 0);
  group.add(water, spire);

  // 7. Classic 2016 Blocky Trees around Perimeter
  const trunkMat = new THREE.MeshStandardMaterial({ map: createStudTexture('#78350F', 1, 2, maxAniso), roughness: 0.7 });
  const leafMat = new THREE.MeshStandardMaterial({ map: createStudTexture('#15803D', 2, 2, maxAniso), roughness: 0.55 });

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + seed * 0.2;
    const dist = 28 + (i % 3) * 8;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;

    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.2, 1.4), trunkMat);
    trunk.position.set(tx, 2.1, tz);
    trunk.castShadow = true;
    const leaves = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.2, 4.4), leafMat);
    leaves.position.set(tx, 6.0, tz);
    leaves.castShadow = true;
    group.add(trunk, leaves);
    addBoxCollider(tx, tz, 1.5, 1.5, 5);
  }

  // 8. Collectible Golden Classic Blocks
  const goldCoords: [number, number, number][] = [
    [-14, 12.2, -10], // Watchtower top!
    [14, 1.2, -3.5],  // House entrance
    [-4, 9.5, -44],   // Obby summit
    [22, 1.2, 12],
    [-22, 1.2, 15],
    [0, 4.2, 0],      // Fountain top
    [26, 1.2, -22],
    [-26, 1.2, -24],
  ];
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FACC15',
    emissive: '#CA8A04',
    emissiveIntensity: 0.55,
    metalness: 0.8,
    roughness: 0.2,
  });

  goldCoords.forEach(([gx, gy, gz], idx) => {
    const g = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), goldMat);
    g.add(block);
    g.position.set(gx, gy, gz);
    group.add(g);
    collectibles.push({
      id: `ro16_gold_${idx}`,
      mesh: g,
      position: new THREE.Vector3(gx, gy, gz),
      collected: false,
      label: `Bloco Clássico #${idx + 1}`,
    });
  });

  // 9. Classic 2016 Blocky NPC Players
  const classicNpcs: { skin: string; shirt: string; hat: 'cartola_2016' | 'bone_rocorp' | 'none'; center: [number, number]; radius: number }[] = [
    { skin: '#FACC15', shirt: 'classico_2016', hat: 'cartola_2016', center: [0, 0], radius: 8 },
    { skin: '#FACC15', shirt: 'rocorp_azul', hat: 'bone_rocorp', center: [10, 6], radius: 6 },
    { skin: '#F3C6A5', shirt: 'jaqueta_alpina', hat: 'none', center: [-10, 10], radius: 7 },
  ];

  classicNpcs.forEach((cn, i) => {
    const rig = buildHumanoidAvatar(
      {
        gender: i === 2 ? 'Feminino' : 'Masculino',
        skinColor: cn.skin,
        hairColor: '#1E293B',
        hairStyle: 'classico',
        hat: cn.hat,
        outfit: cn.shirt as 'classico_2016' | 'rocorp_azul' | 'jaqueta_alpina',
        accessory: 'none',
        pantsColor: '#16A34A',
      },
      true
    );
    group.add(rig.root);
    npcs.push({
      avatar: rig,
      angle: i * 2.1,
      center: new THREE.Vector3(cn.center[0], 0, cn.center[1]),
      radius: cn.radius,
    });
  });

  const placedBricksGroup = new THREE.Group();
  group.add(placedBricksGroup);

  return {
    group,
    colliders,
    ladders,
    collectibles,
    npcs,
    placedBricksGroup,
    smokeCubes,
  };
}
