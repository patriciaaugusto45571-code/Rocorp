import * as THREE from 'three';
import {
  createBrickTexture,
  createMarketFloorTexture,
  createProductShelfTexture,
  createStoneTexture,
  createSwissBannerTexture,
  createWarehouseWallTexture,
  createWoodTexture,
} from './textures';
import { buildHumanoidAvatar, RiggedAvatar } from './avatarBuilder';
import { SwissMarketRole } from '../types/rocorp';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface MarketStation {
  id: string;
  label: string;
  role: SwissMarketRole;
  position: THREE.Vector3;
  actionText: string;
  rewardCoins: number;
  markerMesh: THREE.Mesh;
}

export interface MarketNPC {
  avatar: RiggedAvatar;
  isCustomer: boolean;
  waypoints: THREE.Vector3[];
  currentWp: number;
  waitTimer: number;
  speed: number;
}

export interface SwissMarketSceneData {
  group: THREE.Group;
  colliders: ColliderBox[];
  stations: MarketStation[];
  npcs: MarketNPC[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function buildSwissMarketWarehouse(maxAniso = 4): SwissMarketSceneData {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const stations: MarketStation[] = [];
  const npcs: MarketNPC[] = [];

  const W = 62;
  const D = 50;
  const H = 14;

  const addCollider = (cx: number, cz: number, w: number, d: number, h = 4) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY: h,
    });
  };

  // 1. Textured Warehouse Floor (tiled polished stone)
  const floorTex = createMarketFloorTexture(20, 16, maxAniso);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.35, metalness: 0.08 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Exterior apron around warehouse
  const exteriorMat = new THREE.MeshStandardMaterial({
    map: createStoneTexture('#64748B', 16, 16, maxAniso),
    roughness: 0.85,
  });
  const extPlane = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), exteriorMat);
  extPlane.rotation.x = -Math.PI / 2;
  extPlane.position.y = -0.05;
  extPlane.receiveShadow = true;
  group.add(extPlane);

  // 2. Grand Warehouse Walls (corrugated steel + glass entrance front)
  const wallTex = createWarehouseWallTexture('#CBD5E1', 8, 2, maxAniso);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.55, metalness: 0.35 });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.45 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.7 });

  // Back Wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.8), wallMat);
  backWall.position.set(0, H / 2, -D / 2);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Left & Right Walls
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, H, D), wallMat);
  leftWall.position.set(-W / 2, H / 2, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = W / 2;
  group.add(leftWall, rightWall);

  // Front Wall with huge sliding glass entrance
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(22, H, 0.8), wallMat);
  frontLeft.position.set(-W / 2 + 11, H / 2, D / 2);
  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(22, H, 0.8), wallMat);
  frontRight.position.set(W / 2 - 11, H / 2, D / 2);
  const frontTop = new THREE.Mesh(new THREE.BoxGeometry(18, H - 5, 0.8), wallMat);
  frontTop.position.set(0, H - (H - 5) / 2, D / 2);
  group.add(frontLeft, frontRight, frontTop);

  // Entrance Glass Doors (transparent)
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#BAE6FD',
    transparent: true,
    opacity: 0.32,
    roughness: 0.1,
    metalness: 0.1,
  });
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(16, 4.8, 0.12), glassMat);
  doorGlass.position.set(0, 2.4, D / 2);
  group.add(doorGlass);

  // Overhead Warehouse Roof Trusses & Skylights
  for (let z = -D / 2 + 6; z <= D / 2 - 6; z += 10) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 1, 0.55, 0.45), steelMat);
    beam.position.set(0, H - 0.8, z);
    group.add(beam);

    // Suspended warehouse LED light bar
    const lampFixture = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.18, 0.5),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FEF9C3', emissiveIntensity: 1.4 })
    );
    lampFixture.position.set(-14, H - 1.3, z);
    const lampFixture2 = lampFixture.clone();
    lampFixture2.position.x = 14;
    group.add(lampFixture, lampFixture2);

    // Hanging Swiss Cross Flags
    const flagTex = createSwissBannerTexture('SCHWEIZ MARKT', '#DC2626', maxAniso);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 1.5, 0.08),
      new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.5 })
    );
    flag.position.set(0, H - 2.3, z);
    group.add(flag);
  }

  // Translucent high roof panels
  const roof = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.65, side: THREE.DoubleSide })
  );
  roof.rotation.x = Math.PI / 2;
  roof.position.y = H;
  group.add(roof);

  // Interior red perimeter stripe
  const stripeBack = new THREE.Mesh(new THREE.BoxGeometry(W - 0.9, 0.6, 0.1), redAccentMat);
  stripeBack.position.set(0, 6.2, -D / 2 + 0.45);
  group.add(stripeBack);

  // 3. HORTI-FRUTI SECTION (Left Rear Quadrant: x = -22..-10, z = -18..-4)
  const woodTex = createWoodTexture('#9A6338', 2, 1, maxAniso);
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 });

  const hfSign = new THREE.Mesh(
    new THREE.BoxGeometry(8, 1.6, 0.25),
    new THREE.MeshStandardMaterial({ map: createSwissBannerTexture('HORTI-FRUTI', '#15803D', maxAniso) })
  );
  hfSign.position.set(-19, 5.2, -23.8);
  group.add(hfSign);

  const produceColors = ['#EF4444', '#84CC16', '#F97316', '#EAB308', '#22C55E', '#DC2626'];
  for (let i = 0; i < 6; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = -24 + col * 5.2;
    const bz = -17 + row * 4.5;

    const crate = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 2.2), woodMat);
    crate.position.set(bx, 0.55, bz);
    crate.castShadow = true;
    crate.receiveShadow = true;
    group.add(crate);
    addCollider(bx, bz, 3.4, 2.2, 1.4);

    // Textured fruits/veg inside crate
    const itemMat = new THREE.MeshStandardMaterial({ color: produceColors[i], roughness: 0.45 });
    for (let p = 0; p < 8; p++) {
      const item = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), itemMat);
      item.position.set(bx - 1.1 + (p % 4) * 0.72, 1.22, bz - 0.45 + Math.floor(p / 4) * 0.8);
      group.add(item);
    }
  }

  // 4. AÇOUGUE SECTION (Back Center-Left: x = -6..6, z = -22)
  const butcherSign = new THREE.Mesh(
    new THREE.BoxGeometry(8, 1.6, 0.25),
    new THREE.MeshStandardMaterial({ map: createSwissBannerTexture('AÇOUGUE', '#991B1B', maxAniso) })
  );
  butcherSign.position.set(0, 5.2, -23.8);
  group.add(butcherSign);

  const counterMat = new THREE.MeshStandardMaterial({
    map: createStoneTexture('#F1F5F9', 3, 1, maxAniso),
    roughness: 0.3,
    metalness: 0.2,
  });
  const butcherCounter = new THREE.Mesh(new THREE.BoxGeometry(11, 1.2, 2.2), counterMat);
  butcherCounter.position.set(0, 0.6, -18.5);
  butcherCounter.castShadow = true;
  group.add(butcherCounter);
  addCollider(0, -18.5, 11, 2.2, 2.2);

  const butcherGlass = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.9, 1.8), glassMat);
  butcherGlass.position.set(0, 1.65, -18.5);
  group.add(butcherGlass);

  // Meat cuts & butcher block inside
  const meatMat = new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.45 });
  for (let m = -4; m <= 4; m += 2) {
    const steak = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.8), meatMat);
    steak.position.set(m, 1.32, -18.5);
    group.add(steak);
  }
  const block = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 1.6), woodMat);
  block.position.set(0, 0.55, -22.2);
  group.add(block);
  addCollider(0, -22.2, 2.4, 1.6, 1.5);

  // 5. PADARIA SECTION (Right Rear Quadrant: x = 14..26, z = -22..-12)
  const bakerySign = new THREE.Mesh(
    new THREE.BoxGeometry(8, 1.6, 0.25),
    new THREE.MeshStandardMaterial({ map: createSwissBannerTexture('PADARIA ZOPF', '#B45309', maxAniso) })
  );
  bakerySign.position.set(19, 5.2, -23.8);
  group.add(bakerySign);

  const brickTex = createBrickTexture('#9A3412', '#E7E5E4', 2, 2, maxAniso);
  const ovenMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.8 });
  const oven = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.2, 3.2), ovenMat);
  oven.position.set(22, 2.1, -21.5);
  oven.castShadow = true;
  group.add(oven);
  addCollider(22, -21.5, 5.5, 3.2, 4.2);

  const fireGlow = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.2, 0.2),
    new THREE.MeshStandardMaterial({ color: '#F97316', emissive: '#EA580C', emissiveIntensity: 2 })
  );
  fireGlow.position.set(22, 1.3, -19.85);
  group.add(fireGlow);

  // Bread display racks
  const breadMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.65 });
  for (let r = 0; r < 2; r++) {
    const rackX = 15 + r * 6;
    const rack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 2.0), woodMat);
    rack.position.set(rackX, 0.65, -15.5);
    rack.castShadow = true;
    group.add(rack);
    addCollider(rackX, -15.5, 4.2, 2.0, 1.5);

    for (let b = -1.4; b <= 1.4; b += 0.9) {
      const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.45, 4, 6), breadMat);
      loaf.rotation.z = Math.PI / 2;
      loaf.position.set(rackX + b, 1.45, -15.5);
      group.add(loaf);
    }
  }

  // 6. PRATELEIRAS / SUPERMARKET AISLES (Center Warehouse: 4 long double-sided aisles)
  const shelfFrameMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.5 });
  const shelfTexA = createProductShelfTexture(['#DC2626', '#FACC15', '#2563EB', '#16A34A'], maxAniso);
  const shelfTexB = createProductShelfTexture(['#7C3AED', '#F97316', '#0EA5E9', '#E11D48'], maxAniso);

  const aisleXs = [-16, -5.5, 5.5, 16];
  aisleXs.forEach((ax, idx) => {
    const prodMat = new THREE.MeshStandardMaterial({
      map: idx % 2 === 0 ? shelfTexA : shelfTexB,
      roughness: 0.45,
    });
    const shelfCore = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 12.5), shelfFrameMat);
    shelfCore.position.set(ax, 1.6, -2.5);
    shelfCore.castShadow = true;
    shelfCore.receiveShadow = true;
    group.add(shelfCore);
    addCollider(ax, -2.5, 2.4, 12.5, 3.2);

    // Textured product facades on both sides
    const leftGoods = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 2.6), prodMat);
    leftGoods.position.set(ax - 1.22, 1.65, -2.5);
    leftGoods.rotation.y = -Math.PI / 2;

    const rightGoods = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 2.6), prodMat);
    rightGoods.position.set(ax + 1.22, 1.65, -2.5);
    rightGoods.rotation.y = Math.PI / 2;

    group.add(leftGoods, rightGoods);
  });

  // 7. CAIXAS & EMPACOTAMENTO (Front Area: z = 12..18)
  const cashierSign = new THREE.Mesh(
    new THREE.BoxGeometry(10, 1.5, 0.25),
    new THREE.MeshStandardMaterial({ map: createSwissBannerTexture('CAIXAS E EMPACOTAMENTO', '#1D4ED8', maxAniso) })
  );
  cashierSign.position.set(0, 5.2, 16);
  group.add(cashierSign);

  const beltMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.8 });
  const registerMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.35, metalness: 0.4 });
  const laneXs = [-16, -6, 6, 16];

  laneXs.forEach((lx) => {
    const lane = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 6.5), redAccentMat);
    lane.position.set(lx, 0.525, 13.5);
    lane.castShadow = true;
    group.add(lane);
    addCollider(lx, 13.5, 2.2, 6.5, 1.3);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 4.2), beltMat);
    belt.position.set(lx, 1.08, 12.6);
    const register = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.8), registerMat);
    register.position.set(lx - 0.4, 1.4, 15.2);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.42, 0.08),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.8 })
    );
    screen.position.set(lx - 0.4, 1.85, 15.2);
    group.add(belt, register, screen);
  });

  // 8. ESCRITÓRIO DO GERENTE (Elevated platform at Right Front/Mid: x = 25, z = 6)
  const officeFloor = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 10), woodMat);
  officeFloor.position.set(26, 0.25, 6);
  group.add(officeFloor);

  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 1.6), woodMat);
  desk.position.set(26, 1.0, 6);
  group.add(desk);
  addCollider(26, 6, 3.2, 1.6, 1.6);

  const mgrSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 1.2, 0.2),
    new THREE.MeshStandardMaterial({ map: createSwissBannerTexture('GERÊNCIA', '#0F172A', maxAniso) })
  );
  mgrSign.position.set(26, 4.4, 1);
  group.add(mgrSign);

  // 9. Interactive Job Stations
  const makeMarker = (x: number, z: number, colorHex: string) => {
    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.1, 16),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.78,
      })
    );
    marker.position.set(x, 0.08, z);
    group.add(marker);
    return marker;
  };

  stations.push(
    {
      id: 'st-horti',
      label: 'Horti-Fruti Suíço',
      role: 'Repositor',
      position: new THREE.Vector3(-18, 0, -11),
      actionText: 'Repor caixas de maçãs e legumes (+12 RoCoins)',
      rewardCoins: 12,
      markerMesh: makeMarker(-18, -11, '#22C55E'),
    },
    {
      id: 'st-acougue',
      label: 'Balcão do Açougue',
      role: 'Acougueiro',
      position: new THREE.Vector3(0, 0, -15.5),
      actionText: 'Cortar e embalar cortes suíços (+16 RoCoins)',
      rewardCoins: 16,
      markerMesh: makeMarker(0, -15.5, '#EF4444'),
    },
    {
      id: 'st-padaria',
      label: 'Fornalha da Padaria',
      role: 'Padeiro',
      position: new THREE.Vector3(18, 0, -12),
      actionText: 'Assar pães Zopf e croissants (+15 RoCoins)',
      rewardCoins: 15,
      markerMesh: makeMarker(18, -12, '#F59E0B'),
    },
    {
      id: 'st-prateleira',
      label: 'Corredor de Chocolates',
      role: 'Repositor',
      position: new THREE.Vector3(-5.5, 0, 5.5),
      actionText: 'Organizar prateleiras de chocolate e queijos (+14 RoCoins)',
      rewardCoins: 14,
      markerMesh: makeMarker(-5.5, 5.5, '#3B82F6'),
    },
    {
      id: 'st-caixa',
      label: 'Caixa Registradora #2',
      role: 'Caixa',
      position: new THREE.Vector3(-3.2, 0, 14.5),
      actionText: 'Passar compras de cliente no leitor (+18 RoCoins)',
      rewardCoins: 18,
      markerMesh: makeMarker(-3.2, 14.5, '#06B6D4'),
    },
    {
      id: 'st-empacotar',
      label: 'Estação de Empacotamento',
      role: 'Empacotador',
      position: new THREE.Vector3(6, 0, 17.8),
      actionText: 'Empacotar compras nas sacolas recicláveis (+15 RoCoins)',
      rewardCoins: 15,
      markerMesh: makeMarker(6, 17.8, '#8B5CF6'),
    },
    {
      id: 'st-gerente',
      label: 'Mesa da Gerência',
      role: 'Gerente',
      position: new THREE.Vector3(24, 0.5, 8.5),
      actionText: 'Autorizar turno e bônus do mercado (+30 RoCoins)',
      rewardCoins: 30,
      markerMesh: makeMarker(24, 8.5, '#FACC15'),
    }
  );

  // 10. Spawn AI Customers & AI Coworkers inside the Supermarket
  const npcConfigs: { isCustomer: boolean; outfit: 'mercado_suico' | 'jaqueta_alpina' | 'rocorp_azul' | 'terno_gerente'; hat: 'none' | 'gorro_suico' | 'bone_rocorp'; gender: 'Masculino' | 'Feminino'; wps: [number, number][] }[] = [
    // Customers shopping around produce, aisles, bakery, and checkout
    {
      isCustomer: true,
      outfit: 'jaqueta_alpina',
      hat: 'none',
      gender: 'Feminino',
      wps: [[-10, 20], [-20, -10], [-10, -2], [-6, 10], [-6, 18]],
    },
    {
      isCustomer: true,
      outfit: 'rocorp_azul',
      hat: 'bone_rocorp',
      gender: 'Masculino',
      wps: [[10, 20], [15, -10], [5.5, 4], [6, 12], [6, 19]],
    },
    {
      isCustomer: true,
      outfit: 'jaqueta_alpina',
      hat: 'none',
      gender: 'Masculino',
      wps: [[-2, 19], [0, -14], [12, -14], [16, 4], [16, 18]],
    },
    {
      isCustomer: true,
      outfit: 'rocorp_azul',
      hat: 'none',
      gender: 'Feminino',
      wps: [[4, 21], [-16, 4], [-18, -14], [-10, -14], [-16, 16]],
    },
    // AI Workers at stations
    {
      isCustomer: false,
      outfit: 'mercado_suico',
      hat: 'gorro_suico',
      gender: 'Feminino',
      wps: [[-7.8, 14.5], [-7.8, 15.5]],
    },
    {
      isCustomer: false,
      outfit: 'mercado_suico',
      hat: 'gorro_suico',
      gender: 'Masculino',
      wps: [[16, 17.5], [17.2, 17.5]],
    },
    {
      isCustomer: false,
      outfit: 'mercado_suico',
      hat: 'gorro_suico',
      gender: 'Masculino',
      wps: [[20, -17], [16, -18], [20, -17]],
    },
  ];

  npcConfigs.forEach((nc, idx) => {
    const rig = buildHumanoidAvatar({
      gender: nc.gender,
      skinColor: idx % 2 === 0 ? '#F3C6A5' : '#D89E72',
      hairColor: idx % 2 === 0 ? '#2B1F1A' : '#78350F',
      hairStyle: nc.gender === 'Feminino' ? 'longo' : 'curto',
      hat: nc.hat,
      outfit: nc.outfit,
      accessory: nc.isCustomer ? 'mochila' : 'cracha_vip',
      pantsColor: '#1E293B',
    });
    const wps = nc.wps.map(([x, z]) => new THREE.Vector3(x, 0, z));
    rig.root.position.copy(wps[0]);
    group.add(rig.root);

    npcs.push({
      avatar: rig,
      isCustomer: nc.isCustomer,
      waypoints: wps,
      currentWp: 1 % wps.length,
      waitTimer: Math.random() * 2,
      speed: nc.isCustomer ? 2.6 : 1.6,
    });
  });

  return {
    group,
    colliders,
    stations,
    npcs,
    bounds: {
      minX: -W / 2 + 1.5,
      maxX: W / 2 - 1.5,
      minZ: -D / 2 + 1.5,
      maxZ: D / 2 - 1.5,
    },
  };
}
