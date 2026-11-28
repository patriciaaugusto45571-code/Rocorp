import * as THREE from 'three';
import { IndustryMachineDef, PipeMaterialType } from '../data/myIndustryCatalog';
import { createStoneTexture } from './textures';

export interface MyIndustryTerrainData {
  group: THREE.Group;
  placedGroup: THREE.Group;
  groundPlane: THREE.Mesh;
  gridSize: number;
  getHeightAt: (x: number, z: number) => number;
  getZoneAt: (x: number, z: number) => 'agua' | 'petroleo' | 'minerio' | 'quimica' | 'plano';
}

const pipeTexCache = new Map<string, THREE.CanvasTexture>();

function createPipeMaterialTexture(mat: PipeMaterialType, maxAniso = 4): THREE.CanvasTexture {
  const key = `pipe_${mat}`;
  if (pipeTexCache.has(key)) return pipeTexCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (mat === 'ferrujo') {
    // Rusted corroded iron texture
    ctx.fillStyle = '#7C2D12';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#C2410C' : i % 3 === 1 ? '#451A03' : '#9A3412';
      ctx.fillRect((i * 53) % 244, (i * 89) % 244, 12 + (i % 14), 8 + (i % 10));
    }
    ctx.strokeStyle = '#431407';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 248);
  } else if (mat === 'ferro') {
    // Cast iron forged metallic texture with rivets
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(0, y, 256, 16);
    }
    ctx.fillStyle = '#94A3B8';
    for (let x = 16; x < 256; x += 48) {
      ctx.beginPath();
      ctx.arc(x, 24, 5, 0, Math.PI * 2);
      ctx.arc(x, 232, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Clean industrial PVC plastic texture with pressure stripe
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(0, 112, 256, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 24, 256, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  pipeTexCache.set(key, tex);
  return tex;
}

export function buildMyIndustryEmptyWorld(maxAniso = 4): MyIndustryTerrainData {
  const group = new THREE.Group();
  const placedGroup = new THREE.Group();
  group.add(placedGroup);

  const gridSize = 2;

  const getZoneAt = (x: number, z: number): 'agua' | 'petroleo' | 'minerio' | 'quimica' | 'plano' => {
    if (x < -18) return 'agua';
    if (Math.hypot(x - 18, z - 12) < 11) return 'petroleo';
    if (Math.hypot(x - 18, z + 14) < 10) return 'minerio';
    if (Math.hypot(x + 2, z + 18) < 9) return 'quimica';
    return 'plano';
  };

  const getHeightAt = (x: number, z: number) => {
    if (x < -22) return -0.55;
    const dist = Math.hypot(x, z);
    if (dist > 44) return Math.min(10, (dist - 44) * 0.45);
    return 0;
  };

  // 1. Industrial Sector Terrain Base (EMPTY of any machines at start!)
  const terrainTex = createStoneTexture('#3F444E', 24, 24, maxAniso);
  const groundMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    roughness: 0.88,
    metalness: 0.08,
  });
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.receiveShadow = true;
  group.add(groundPlane);

  // Subtle Grid Helper on buildable valley
  const grid = new THREE.GridHelper(84, 42, '#334155', '#1E293B');
  grid.position.y = 0.02;
  group.add(grid);

  // 2. River / Water Deposit on West Edge (x < -18)
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 110),
    new THREE.MeshStandardMaterial({
      color: '#0284C7',
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.86,
    })
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(-32, 0.05, 0);
  group.add(waterMesh);

  // 3. Crude Oil Pools Deposit (East-South: x = 18, z = 12)
  const oilPoolMat = new THREE.MeshStandardMaterial({
    color: '#090D16',
    roughness: 0.12,
    metalness: 0.6,
  });
  for (let i = 0; i < 4; i++) {
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.5 - i * 0.4, 3.8 - i * 0.4, 0.08, 12), oilPoolMat);
    pool.position.set(16 + (i % 2) * 5, 0.05, 9 + Math.floor(i / 2) * 5);
    group.add(pool);
  }

  // 4. Copper & Iron Ore Veins (East-North: x = 18, z = -14)
  const copperMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.65, flatShading: true });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.55, metalness: 0.45, flatShading: true });
  for (let i = 0; i < 10; i++) {
    const ore = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.65 + (i % 3) * 0.22, 0),
      i % 2 === 0 ? copperMat : ironMat
    );
    ore.position.set(14 + (i % 4) * 2.6, 0.35, -18 + Math.floor(i / 4) * 3.2);
    ore.castShadow = true;
    group.add(ore);
  }

  // 5. Sulfur / Silica Chemical Deposit (North: x = -2, z = -18)
  const sulfurMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.7, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), sulfurMat);
    crystal.position.set(-6 + (i % 4) * 2.8, 0.4, -20 + Math.floor(i / 4) * 3);
    crystal.castShadow = true;
    group.add(crystal);
  }

  // 6. Natural Rocky Perimeter Hills (Zero machines placed!)
  const rockMat = new THREE.MeshStandardMaterial({ color: '#57534E', roughness: 0.9, flatShading: true });
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r = 46 + (i % 3) * 3;
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    const h = 4 + (i % 5) * 2.2;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(5.5, h, 5), rockMat);
    hill.position.set(rx, h / 2 - 0.5, rz);
    hill.castShadow = true;
    group.add(hill);
  }

  return {
    group,
    placedGroup,
    groundPlane,
    gridSize,
    getHeightAt,
    getZoneAt,
  };
}

export function buildIndustryMachineMesh(
  def: IndustryMachineDef,
  maxAniso = 4
): { group: THREE.Group; spinners: THREE.Object3D[]; glowMeshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  const spinners: THREE.Object3D[] = [];
  const glowMeshes: THREE.Mesh[] = [];

  const metalMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.4,
    metalness: 0.65,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.5,
    metalness: 0.55,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    roughness: 0.38,
    metalness: 0.25,
  });

  // 1. PIPES & PLUMBING (Ferrujo / Ferro / Plástico)
  if (def.category === 'tubos' && def.pipeMaterial) {
    const pipeTex = createPipeMaterialTexture(def.pipeMaterial, maxAniso);
    const pipeMat = new THREE.MeshStandardMaterial({
      map: pipeTex,
      roughness: def.pipeMaterial === 'plastico' ? 0.22 : def.pipeMaterial === 'ferro' ? 0.4 : 0.85,
      metalness: def.pipeMaterial === 'plastico' ? 0.05 : def.pipeMaterial === 'ferro' ? 0.72 : 0.32,
    });
    const collarMat =
      def.pipeMaterial === 'plastico'
        ? new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.3 })
        : pipeMat;

    // Support saddle on ground
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.7), darkSteelMat);
    saddle.position.y = 0.08;
    group.add(saddle);

    const shape = def.pipeShape || 'reto';
    const r = 0.3;

    if (shape === 'cotovelo') {
      const segA = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.0, 12), pipeMat);
      segA.rotation.z = Math.PI / 2;
      segA.position.set(-0.45, 0.55, 0);
      const segB = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.0, 12), pipeMat);
      segB.rotation.x = Math.PI / 2;
      segB.position.set(0, 0.55, 0.45);
      const joint = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15, 10, 8), collarMat);
      joint.position.set(0, 0.55, 0);
      group.add(segA, segB, joint);
    } else if (shape === 'jun_t' || shape === 'cruzamento') {
      const main = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.0, 12), pipeMat);
      main.rotation.z = Math.PI / 2;
      main.position.y = 0.55;
      const cross = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, shape === 'cruzamento' ? 2.0 : 1.05, 12),
        pipeMat
      );
      cross.rotation.x = Math.PI / 2;
      cross.position.set(0, 0.55, shape === 'cruzamento' ? 0 : 0.48);
      const hub = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), collarMat);
      hub.position.y = 0.55;
      group.add(main, cross, hub);
    } else if (shape === 'tanque') {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.45, 14), pipeMat);
      tank.position.y = 0.82;
      tank.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.14, 14), collarMat);
      cap.position.y = 1.56;
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 2.0, 10), pipeMat);
      stub.rotation.z = Math.PI / 2;
      stub.position.y = 0.55;
      group.add(tank, cap, stub);
    } else if (shape === 'ponte') {
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.9, 12), pipeMat);
      arch.rotation.z = Math.PI / 2;
      arch.position.y = 1.35;
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.0, 10), pipeMat);
      legL.position.set(-0.78, 0.85, 0);
      const legR = legL.clone();
      legR.position.x = 0.78;
      group.add(arch, legL, legR);
    } else {
      // Straight pipe + flanges + valve/pump/filter accents
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.0, 12), pipeMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.y = 0.55;
      pipe.castShadow = true;
      const flangeL = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.32, r * 1.32, 0.14, 12), collarMat);
      flangeL.rotation.z = Math.PI / 2;
      flangeL.position.set(-0.92, 0.55, 0);
      const flangeR = flangeL.clone();
      flangeR.position.x = 0.92;
      group.add(pipe, flangeL, flangeR);

      if (shape === 'valvula' || shape === 'antirretorno') {
        const wheel = new THREE.Mesh(
          new THREE.TorusGeometry(0.26, 0.06, 6, 12),
          new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.35 })
        );
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(0, 1.05, 0);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 6), metalMat);
        stem.position.set(0, 0.82, 0);
        group.add(wheel, stem);
        spinners.push(wheel);
      } else if (shape === 'bomba' || shape === 'filtro' || shape === 'medidor') {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 0.85), accentMat);
        housing.position.set(0, 0.62, 0);
        group.add(housing);
      }
    }

    return { group, spinners, glowMeshes };
  }

  // 2. COMPOSITE INDUSTRIAL MACHINES (3-8 parts per category)
  // Base Foundation Pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 1.9), darkSteelMat);
  pad.position.y = 0.11;
  pad.receiveShadow = true;
  pad.castShadow = true;
  group.add(pad);

  if (def.category === 'agua') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 1.3, 12), accentMat);
    tank.position.set(-0.25, 0.86, 0);
    tank.castShadow = true;
    const pumpBox = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.85, 0.9), metalMat);
    pumpBox.position.set(0.42, 0.64, 0);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.18), new THREE.MeshStandardMaterial({ color: '#E0F2FE' }));
    rotor.position.set(-0.25, 1.62, 0);
    group.add(tank, pumpBox, rotor);
    spinners.push(rotor);
  } else if (def.category === 'energia') {
    if (def.id.includes('solar')) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.8, 8), metalMat);
      stand.position.y = 0.6;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 1.45), accentMat);
      panel.position.y = 1.05;
      panel.rotation.x = 0.38;
      group.add(stand, panel);
    } else if (def.id.includes('eolica')) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 3.0, 8), accentMat);
      mast.position.y = 1.65;
      const hub = new THREE.Group();
      hub.position.set(0, 3.05, 0.25);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.06), accentMat);
        const a = (b * Math.PI * 2) / 3;
        blade.rotation.z = a;
        blade.position.set(Math.sin(a) * -0.58, Math.cos(a) * 0.58, 0);
        hub.add(blade);
      }
      group.add(mast, hub);
      spinners.push(hub);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.1, 1.45), metalMat);
      body.position.y = 0.76;
      body.castShadow = true;
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 1.35, 10),
        new THREE.MeshStandardMaterial({ color: def.accentHex, emissive: def.accentHex, emissiveIntensity: 0.9 })
      );
      core.position.y = 0.92;
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 6, 14), accentMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 1.45;
      group.add(body, core, coil);
      glowMeshes.push(core);
    }
  } else if (def.category === 'extracao') {
    const derrick = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 4), metalMat);
    derrick.position.y = 1.3;
    derrick.rotation.y = Math.PI / 4;
    derrick.castShadow = true;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.28), accentMat);
    beam.position.y = 2.05;
    const drill = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.08, 1.2, 8), accentMat);
    drill.position.y = 0.8;
    group.add(derrick, beam, drill);
    spinners.push(drill);
  } else if (def.category === 'petroleo' || def.category === 'quimica') {
    const vat1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.3, 12), metalMat);
    vat1.position.set(-0.36, 1.35, -0.2);
    vat1.castShadow = true;
    const vat2 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.7, 12), accentMat);
    vat2.position.set(0.4, 1.05, 0.22);
    vat2.castShadow = true;
    const bridgePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.95, 8), metalMat);
    bridgePipe.rotation.z = Math.PI / 2;
    bridgePipe.position.set(0, 1.65, 0);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshStandardMaterial({ color: def.accentHex, emissive: def.accentHex, emissiveIntensity: 1.2 })
    );
    beacon.position.set(-0.36, 2.6, -0.2);
    group.add(vat1, vat2, bridgePipe, beacon);
    glowMeshes.push(beacon);
  } else if (def.category === 'ambiental') {
    if (def.id.includes('barreira') || def.id.includes('muro')) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.1, 0.45), accentMat);
      wall.position.y = 1.25;
      wall.castShadow = true;
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 0.55), metalMat);
      baffle.position.y = 2.1;
      group.add(wall, baffle);
    } else {
      const scrubber = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 1.75, 10), accentMat);
      scrubber.position.y = 1.08;
      scrubber.castShadow = true;
      const fan = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.22), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
      fan.position.y = 2.02;
      group.add(scrubber, fan);
      spinners.push(fan);
    }
  } else if (def.category === 'logistica') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 1.1), metalMat);
    belt.position.y = 0.36;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.8), accentMat);
    strip.position.y = 0.52;
    group.add(belt, strip);
  } else {
    // Manufacturing & Control Cores
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.15, 1.58), metalMat);
    hull.position.y = 0.78;
    hull.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.35, 1.25), accentMat);
    roof.position.y = 1.52;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 8), darkSteelMat);
    stack.position.set(0.45, 1.9, -0.45);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.42),
      new THREE.MeshStandardMaterial({ color: def.accentHex, emissive: def.accentHex, emissiveIntensity: 0.9 })
    );
    core.position.set(-0.3, 1.82, 0.3);
    group.add(hull, roof, stack, core);
    glowMeshes.push(core);
  }

  return { group, spinners, glowMeshes };
}
