import * as THREE from 'three';
import { AvatarConfig, EmoteType, RO2016Tool } from '../types/rocorp';
import { createStudTexture } from './textures';

export interface RiggedAvatar {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  toolMount: THREE.Group;
  setTool: (tool: RO2016Tool | null) => void;
  animate: (
    time: number,
    dt: number,
    state: {
      speed: number;
      isGrounded: boolean;
      isSwimming: boolean;
      isClimbing: boolean;
      emote: EmoteType;
      swinging?: boolean;
    }
  ) => void;
}

const OUTFIT_COLORS: Record<AvatarConfig['outfit'], { shirt: string; accent: string; apron?: boolean }> = {
  rocorp_azul: { shirt: '#2563EB', accent: '#0F172A' },
  mercado_suico: { shirt: '#DC2626', accent: '#FFFFFF', apron: true },
  viking_couro: { shirt: '#78350F', accent: '#D97706' },
  jaqueta_alpina: { shirt: '#059669', accent: '#F8FAFC' },
  classico_2016: { shirt: '#1D4ED8', accent: '#FACC15' },
  terno_gerente: { shirt: '#111827', accent: '#E11D48' },
};

function makeFaceTexture(skinHex: string, gender: 'Masculino' | 'Feminino'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 128, 128);

  // Classic crisp eyes
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(42, 54, 6, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(86, 54, 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye shine
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(40, 49, 3, 3);
  ctx.fillRect(84, 49, 3, 3);

  // Feminine eyelashes & subtle blush
  if (gender === 'Feminino') {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(33, 48);
    ctx.lineTo(39, 46);
    ctx.moveTo(95, 48);
    ctx.lineTo(89, 46);
    ctx.stroke();

    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.beginPath();
    ctx.ellipse(30, 70, 8, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(98, 70, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smile
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(64, 72, 16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildHumanoidAvatar(config: AvatarConfig, classicStuds = false): RiggedAvatar {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.9;
  root.add(hips);

  const isFem = config.gender === 'Feminino';
  const outfitMeta = OUTFIT_COLORS[config.outfit] ?? OUTFIT_COLORS.rocorp_azul;

  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinColor,
    roughness: 0.65,
    metalness: 0.02,
  });

  const shirtMap = classicStuds ? createStudTexture(outfitMeta.shirt, 1, 1) : undefined;
  const shirtMat = new THREE.MeshStandardMaterial({
    color: classicStuds ? '#FFFFFF' : outfitMeta.shirt,
    map: shirtMap ?? null,
    roughness: 0.55,
    metalness: 0.06,
  });

  const pantsMap = classicStuds ? createStudTexture(config.pantsColor, 1, 1) : undefined;
  const pantsMat = new THREE.MeshStandardMaterial({
    color: classicStuds ? '#FFFFFF' : config.pantsColor,
    map: pantsMap ?? null,
    roughness: 0.72,
    metalness: 0.04,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: outfitMeta.accent,
    roughness: 0.4,
    metalness: 0.15,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.78,
    metalness: 0.05,
  });

  // Torso (blocky humanoid with subtle Masculino/Feminino silhouette variation)
  const torso = new THREE.Group();
  torso.position.y = 0.05;
  hips.add(torso);

  const torsoW = isFem ? 0.82 : 0.96;
  const torsoD = isFem ? 0.44 : 0.5;
  const torsoGeo = new THREE.BoxGeometry(torsoW, 0.92, torsoD);
  const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
  torsoMesh.position.y = 0.46;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Accent collar / chest badge / Swiss apron
  if (outfitMeta.apron) {
    const apronMesh = new THREE.Mesh(
      new THREE.BoxGeometry(torsoW * 0.88, 0.82, torsoD + 0.04),
      accentMat
    );
    apronMesh.position.set(0, 0.42, 0.01);
    torso.add(apronMesh);

    const crossMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.4 });
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.03), crossMat);
    vBar.position.set(0, 0.56, torsoD / 2 + 0.03);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.03), crossMat);
    hBar.position.set(0, 0.56, torsoD / 2 + 0.03);
    torso.add(vBar, hBar);
  } else {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.02, 0.14, torsoD + 0.02), accentMat);
    stripe.position.y = 0.78;
    torso.add(stripe);
  }

  // Head group
  const head = new THREE.Group();
  head.position.y = 0.95;
  torso.add(head);

  const faceTex = makeFaceTexture(config.skinColor, config.gender);
  const headSidesMat = skinMat;
  const headFrontMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.62,
    metalness: 0.02,
  });

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), [
    headSidesMat,
    headSidesMat,
    headSidesMat,
    headSidesMat,
    headFrontMat,
    headSidesMat,
  ]);
  headMesh.position.y = 0.31;
  headMesh.castShadow = true;
  head.add(headMesh);

  // Classic top stud on head when in RO2016 mode
  if (classicStuds) {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), skinMat);
    stud.position.y = 0.65;
    head.add(stud);
  }

  // Hair Styles
  const hairGroup = new THREE.Group();
  head.add(hairGroup);
  if (config.hairStyle === 'curto' || config.hairStyle === 'classico') {
    const topHair = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 0.66), hairMat);
    topHair.position.y = 0.58;
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.14), hairMat);
    backHair.position.set(0, 0.36, -0.28);
    hairGroup.add(topHair, backHair);
  } else if (config.hairStyle === 'longo') {
    const topHair = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.68), hairMat);
    topHair.position.y = 0.59;
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.18), hairMat);
    backHair.position.set(0, 0.24, -0.29);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.36), hairMat);
    sideL.position.set(-0.33, 0.26, -0.05);
    const sideR = sideL.clone();
    sideR.position.x = 0.33;
    hairGroup.add(topHair, backHair, sideL, sideR);
  } else if (config.hairStyle === 'coque') {
    const topHair = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 0.66), hairMat);
    topHair.position.y = 0.58;
    const bun = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), hairMat);
    bun.position.set(0, 0.72, -0.18);
    hairGroup.add(topHair, bun);
  } else if (config.hairStyle === 'moicano') {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.68), hairMat);
    crest.position.set(0, 0.68, 0);
    hairGroup.add(crest);
  }

  // Hats (multi-part composite)
  if (config.hat === 'bone_rocorp') {
    const capMat = new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.45 });
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.68), capMat);
    crown.position.y = 0.64;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.36), new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.5 }));
    brim.position.set(0, 0.55, 0.42);
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.04), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
    emblem.position.set(0, 0.64, 0.35);
    emblem.rotation.z = 0.25;
    head.add(crown, brim, emblem);
  } else if (config.hat === 'coroa') {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.22, metalness: 0.85 });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.66), goldMat);
    band.position.y = 0.66;
    head.add(band);
    for (let i = -1; i <= 1; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), goldMat);
      spike.position.set(i * 0.22, 0.82, 0.28);
      head.add(spike);
    }
  } else if (config.hat === 'capacete_nordico') {
    const ironMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.35, metalness: 0.8 });
    const hornMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.4 });
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.26, 0.7), ironMat);
    dome.position.y = 0.63;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 6), hornMat);
    hornL.position.set(-0.44, 0.72, 0);
    hornL.rotation.z = 0.7;
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 6), hornMat);
    hornR.position.set(0.44, 0.72, 0);
    hornR.rotation.z = -0.7;
    head.add(dome, hornL, hornR);
  } else if (config.hat === 'gorro_suico') {
    const redMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.5 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.68), redMat);
    cap.position.y = 0.65;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.28), whiteMat);
    brim.position.set(0, 0.56, 0.4);
    head.add(cap, brim);
  } else if (config.hat === 'cartola_2016') {
    const topHatMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.4, metalness: 0.2 });
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.84), topHatMat);
    brim.position.y = 0.63;
    const tall = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.56), topHatMat);
    tall.position.y = 0.88;
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.58), new THREE.MeshStandardMaterial({ color: '#2563EB' }));
    ribbon.position.y = 0.71;
    head.add(brim, tall, ribbon);
  }

  // Accessories
  if (config.accessory === 'oculos_escuros') {
    const glassMat = new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.1, metalness: 0.8 });
    const leftLens = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.05), glassMat);
    leftLens.position.set(-0.15, 0.34, 0.33);
    const rightLens = leftLens.clone();
    rightLens.position.x = 0.15;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), glassMat);
    bridge.position.set(0, 0.35, 0.33);
    head.add(leftLens, rightLens, bridge);
  } else if (config.accessory === 'fone_studio') {
    const bandMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.35, metalness: 0.5 });
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.14), bandMat);
    arch.position.y = 0.67;
    const cupL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.24), bandMat);
    cupL.position.set(-0.36, 0.34, 0);
    const cupR = cupL.clone();
    cupR.position.x = 0.36;
    head.add(arch, cupL, cupR);
  } else if (config.accessory === 'mochila') {
    const packMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.65 });
    const strapMat = new THREE.MeshStandardMaterial({ color: '#3B82F6', roughness: 0.4 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.32), packMat);
    bag.position.set(0, 0.46, -torsoD / 2 - 0.16);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.08), strapMat);
    pocket.position.set(0, 0.34, -torsoD / 2 - 0.33);
    torso.add(bag, pocket);
  } else if (config.accessory === 'capa_real') {
    const capeMat = new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.6, side: THREE.DoubleSide });
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.18, 0.06), capeMat);
    cape.position.set(0, 0.32, -torsoD / 2 - 0.06);
    cape.rotation.x = 0.12;
    torso.add(cape);
  } else if (config.accessory === 'cracha_vip') {
    const badgeMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.25, metalness: 0.75 });
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.04), badgeMat);
    badge.position.set(0.22, 0.62, torsoD / 2 + 0.03);
    torso.add(badge);
  }

  // Arms (pivoted at shoulder)
  const armW = isFem ? 0.34 : 0.4;
  const armOffset = torsoW / 2 + armW / 2 + 0.03;

  const leftArm = new THREE.Group();
  leftArm.position.set(-armOffset, 0.85, 0);
  torso.add(leftArm);
  const leftSleeve = new THREE.Mesh(new THREE.BoxGeometry(armW, 0.46, armW), shirtMat);
  leftSleeve.position.y = -0.22;
  leftSleeve.castShadow = true;
  const leftHand = new THREE.Mesh(new THREE.BoxGeometry(armW * 0.92, 0.4, armW * 0.92), skinMat);
  leftHand.position.y = -0.64;
  leftHand.castShadow = true;
  leftArm.add(leftSleeve, leftHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(armOffset, 0.85, 0);
  torso.add(rightArm);
  const rightSleeve = new THREE.Mesh(new THREE.BoxGeometry(armW, 0.46, armW), shirtMat);
  rightSleeve.position.y = -0.22;
  rightSleeve.castShadow = true;
  const rightHand = new THREE.Mesh(new THREE.BoxGeometry(armW * 0.92, 0.4, armW * 0.92), skinMat);
  rightHand.position.y = -0.64;
  rightHand.castShadow = true;
  rightArm.add(rightSleeve, rightHand);

  // Tool mount in right hand (for RO2016 tools or Market scanner)
  const toolMount = new THREE.Group();
  toolMount.position.set(0, -0.82, 0.16);
  rightArm.add(toolMount);

  const setTool = (tool: RO2016Tool | null) => {
    while (toolMount.children.length > 0) {
      toolMount.remove(toolMount.children[0]);
    }
    if (!tool) return;
    if (tool === 'sword') {
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.1), new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.6 }));
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.14), new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.8 }));
      guard.position.set(0, 0.12, 0.06);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.04), new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.85, roughness: 0.2 }));
      blade.position.set(0, 0.62, 0.15);
      blade.rotation.x = 0.45;
      toolMount.add(hilt, guard, blade);
    } else if (tool === 'brick') {
      const brick = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.32, 0.42),
        new THREE.MeshStandardMaterial({ map: createStudTexture('#2563EB', 1, 1), roughness: 0.4 })
      );
      brick.position.set(0, 0.05, 0.22);
      toolMount.add(brick);
    } else if (tool === 'coil') {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.05, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#EF4444', metalness: 0.7, roughness: 0.25 })
      );
      coil.position.set(0, 0.15, 0.05);
      coil.rotation.x = Math.PI / 2;
      toolMount.add(coil);
    } else if (tool === 'flashlight') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 8), new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7 }));
      body.rotation.x = Math.PI / 2;
      body.position.set(0, 0.02, 0.2);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.08, 8), new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: '#FACC15', emissiveIntensity: 1.5 }));
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0.02, 0.43);
      toolMount.add(body, lens);
    }
  };

  // Legs (pivoted at hip)
  const legW = isFem ? 0.36 : 0.42;
  const legSep = isFem ? 0.21 : 0.24;

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-legSep, 0, 0);
  hips.add(leftLeg);
  const leftLegMesh = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.88, legW), pantsMat);
  leftLegMesh.position.y = -0.44;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(legSep, 0, 0);
  hips.add(rightLeg);
  const rightLegMesh = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.88, legW), pantsMat);
  rightLegMesh.position.y = -0.44;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);

  let swingTimer = 0;

  const animate: RiggedAvatar['animate'] = (time, dt, state) => {
    const k = Math.min(1, dt * 12);

    if (state.swinging) {
      swingTimer = 0.25;
    }
    if (swingTimer > 0) {
      swingTimer = Math.max(0, swingTimer - dt);
    }

    // Emotes override idle/stand animations
    if (state.speed < 0.3 && state.isGrounded && !state.isSwimming && !state.isClimbing && state.emote !== 'idle') {
      if (state.emote === 'saudacao') {
        hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.9, k);
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, k);
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -2.55, k);
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.35 + Math.sin(time * 9) * 0.38, k);
        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0.08, k);
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.1, k);
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, k);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, k);
        head.rotation.z = Math.sin(time * 4) * 0.1;
        return;
      }

      if (state.emote === 'vitoria') {
        const hop = Math.abs(Math.sin(time * 6)) * 0.28;
        hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.9 + hop, k);
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -2.85, k);
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.3, k);
        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, -2.85, k);
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.3, k);
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, Math.sin(time * 6) * 0.2, k);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, -Math.sin(time * 6) * 0.2, k);
        head.rotation.z = 0;
        return;
      }

      if (state.emote === 'meditacao') {
        const hover = Math.sin(time * 2.4) * 0.12;
        hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.72 + hover, k);
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, k);
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, -1.25, k);
        leftLeg.rotation.z = THREE.MathUtils.lerp(leftLeg.rotation.z, -0.45, k);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, -1.25, k);
        rightLeg.rotation.z = THREE.MathUtils.lerp(rightLeg.rotation.z, 0.45, k);
        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, -0.75, k);
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.35, k);
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -0.75, k);
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.35, k);
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0.12, k);
        return;
      }
    }

    head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, 0, k);
    head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0, k);
    leftLeg.rotation.z = THREE.MathUtils.lerp(leftLeg.rotation.z, 0, k);
    rightLeg.rotation.z = THREE.MathUtils.lerp(rightLeg.rotation.z, 0, k);

    if (state.isClimbing) {
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.9, k);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.08, k);
      const c = Math.sin(time * 12);
      leftArm.rotation.x = -1.7 + c * 0.6;
      rightArm.rotation.x = -1.7 - c * 0.6;
      leftLeg.rotation.x = -0.4 - c * 0.5;
      rightLeg.rotation.x = -0.4 + c * 0.5;
      return;
    }

    if (state.isSwimming) {
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.85, k);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.95, k);
      const s = Math.sin(time * 7);
      leftArm.rotation.x = -1.8 + s * 0.85;
      rightArm.rotation.x = -1.8 - s * 0.85;
      leftLeg.rotation.x = s * 0.6;
      rightLeg.rotation.x = -s * 0.6;
      return;
    }

    if (!state.isGrounded) {
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.9, k);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.1, k);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, -2.2, k);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -2.2, k);
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0.35, k);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, -0.25, k);
      return;
    }

    if (state.speed > 0.35) {
      const freq = state.speed > 9 ? 13 : 9;
      const amp = state.speed > 9 ? 0.95 : 0.65;
      const w = Math.sin(time * freq);
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.9 + Math.abs(Math.cos(time * freq)) * 0.06, k);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.08, k);
      leftLeg.rotation.x = w * amp;
      rightLeg.rotation.x = -w * amp;
      leftArm.rotation.x = -w * amp * 0.85;
      rightArm.rotation.x = swingTimer > 0 ? -1.4 - Math.sin(swingTimer * 25) * 0.9 : w * amp * 0.85;
      leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.08, k);
      rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.08, k);
    } else {
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, 0.9 + Math.sin(time * 2) * 0.015, k);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, k);
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, k);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, k);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, Math.sin(time * 2) * 0.04, k);
      rightArm.rotation.x =
        swingTimer > 0
          ? -1.4 - Math.sin(swingTimer * 25) * 0.9
          : THREE.MathUtils.lerp(rightArm.rotation.x, -Math.sin(time * 2) * 0.04, k);
      leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.06, k);
      rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.06, k);
    }
  };

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    toolMount,
    setTool,
    animate,
  };
}
