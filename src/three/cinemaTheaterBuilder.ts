import * as THREE from 'three';
import { buildHumanoidAvatar, RiggedAvatar } from './avatarBuilder';
import { createMarketFloorTexture, createWarehouseWallTexture } from './textures';
import { MovieClipItem, MovieProject } from '../types/rocorp';

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface CinemaStation {
  id: 'editor' | 'tv_select';
  label: string;
  actionText: string;
  position: THREE.Vector3;
  markerMesh: THREE.Mesh;
}

export interface CinemaSeatedBot {
  avatar: RiggedAvatar;
  seatPos: THREE.Vector3;
  yaw: number;
}

export interface CinemaTheaterData {
  group: THREE.Group;
  colliders: AABBCollider[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  screenCanvas: HTMLCanvasElement;
  screenCtx: CanvasRenderingContext2D;
  screenTexture: THREE.CanvasTexture;
  stations: CinemaStation[];
  seatedBots: CinemaSeatedBot[];
  roamingBots: { avatar: RiggedAvatar; center: THREE.Vector3; radius: number }[];
  projectorBeam: THREE.Mesh;
}

function drawStickerShape(
  ctx: CanvasRenderingContext2D,
  stickerId: string,
  color: string,
  radius: number
) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;

  if (stickerId === 'estrela' || stickerId === 'coroa') {
    ctx.beginPath();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.46;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (stickerId === 'coracao') {
    ctx.beginPath();
    ctx.moveTo(0, radius * 0.65);
    ctx.bezierCurveTo(-radius * 1.1, -radius * 0.1, -radius * 0.6, -radius * 0.95, 0, -radius * 0.35);
    ctx.bezierCurveTo(radius * 0.6, -radius * 0.95, radius * 1.1, -radius * 0.1, 0, radius * 0.65);
    ctx.fill();
    ctx.stroke();
  } else if (stickerId === 'claquete') {
    ctx.fillStyle = '#27272A';
    ctx.fillRect(-radius * 0.85, -radius * 0.6, radius * 1.7, radius * 1.25);
    ctx.strokeRect(-radius * 0.85, -radius * 0.6, radius * 1.7, radius * 1.25);
    ctx.fillStyle = color;
    ctx.fillRect(-radius * 0.85, -radius * 0.78, radius * 1.7, radius * 0.28);
    ctx.fillStyle = '#FFFFFF';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * radius * 0.32 - 4, -radius * 0.78, 8, radius * 0.28);
    }
  } else if (stickerId === 'pipoca') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-radius * 0.55, -radius * 0.2, radius * 1.1, radius * 0.9);
    ctx.fillStyle = '#F87171';
    for (let i = -1; i <= 1; i += 2) {
      ctx.fillRect(i * radius * 0.25 - 6, -radius * 0.2, 12, radius * 0.9);
    }
    ctx.fillStyle = '#FEF08A';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(i * radius * 0.22, -radius * 0.35, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stickerId === 'trofeu') {
    ctx.fillStyle = color;
    ctx.fillRect(-radius * 0.5, -radius * 0.65, radius, radius * 0.75);
    ctx.fillRect(-radius * 0.14, radius * 0.1, radius * 0.28, radius * 0.45);
    ctx.fillRect(-radius * 0.42, radius * 0.52, radius * 0.84, radius * 0.2);
    ctx.strokeRect(-radius * 0.5, -radius * 0.65, radius, radius * 0.75);
  } else if (stickerId === 'fantasma') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.15, radius * 0.65, Math.PI, 0);
    ctx.lineTo(radius * 0.65, radius * 0.65);
    ctx.lineTo(radius * 0.22, radius * 0.42);
    ctx.lineTo(0, radius * 0.65);
    ctx.lineTo(-radius * 0.22, radius * 0.42);
    ctx.lineTo(-radius * 0.65, radius * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.arc(-radius * 0.22, -radius * 0.15, radius * 0.12, 0, Math.PI * 2);
    ctx.arc(radius * 0.22, -radius * 0.15, radius * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (stickerId === 'bola') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18181B';
    ctx.stroke();
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (stickerId === 'foguete') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.9);
    ctx.lineTo(radius * 0.45, radius * 0.35);
    ctx.lineTo(-radius * 0.45, radius * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(-radius * 0.22, -radius * 0.2, radius * 0.44, radius * 0.55);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, radius * 0.62, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Raio / default badge
    ctx.beginPath();
    ctx.moveTo(radius * 0.15, -radius * 0.85);
    ctx.lineTo(-radius * 0.45, radius * 0.05);
    ctx.lineTo(0, radius * 0.05);
    ctx.lineTo(-radius * 0.15, radius * 0.85);
    ctx.lineTo(radius * 0.45, -radius * 0.05);
    ctx.lineTo(0, -radius * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

export function renderMovieFrameToContext(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  movie: MovieProject,
  timeSec: number,
  imageCache?: Map<string, HTMLImageElement>,
  selectedClipId?: string | null
) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, movie.backgroundHex || '#27272A');
  grad.addColorStop(1, movie.backgroundSecondaryHex || '#7F1D1D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Optional background image
  if (movie.backgroundMediaUrl && imageCache) {
    const bgImg = imageCache.get(movie.backgroundMediaUrl);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.drawImage(bgImg, 0, 0, w, h);
      ctx.restore();
    }
  }

  // Texture patterns
  ctx.save();
  if (movie.texturePattern === 'grade') {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (movie.texturePattern === 'listras') {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = -h; i < w + h; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 20, 0);
      ctx.lineTo(i + 20 - h * 0.4, h);
      ctx.lineTo(i - h * 0.4, h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (movie.texturePattern === 'estrelas') {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 137 + timeSec * 12) % w);
      const sy = ((i * 89) % h);
      const r = (i % 3 === 0 ? 2.4 : 1.3) * (0.7 + 0.3 * Math.sin(timeSec * 3 + i));
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (movie.texturePattern === 'cinema') {
    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, w, 26);
    ctx.fillRect(0, h - 26, w, 26);
    ctx.fillStyle = 'rgba(248,113,113,0.4)';
    for (let x = 12; x < w; x += 32) {
      ctx.fillRect(x, 6, 16, 14);
      ctx.fillRect(x, h - 20, 16, 14);
    }
  } else if (movie.texturePattern === 'xadrez') {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let gx = 0; gx < w; gx += 48) {
      for (let gy = 0; gy < h; gy += 48) {
        if (((gx + gy) / 48) % 2 === 0) ctx.fillRect(gx, gy, 48, 48);
      }
    }
  }
  ctx.restore();

  // Render active clips at timeSec
  const activeClips = movie.clips.filter(
    (c) => timeSec >= c.startTime && timeSec <= c.endTime
  );

  const drawOrder: Record<MovieClipItem['kind'], number> = {
    media_image: 1,
    media_video: 1,
    sticker: 2,
    text: 3,
    speech: 4,
    music_sfx: 0,
  };
  activeClips.sort((a, b) => drawOrder[a.kind] - drawOrder[b.kind]);

  for (const clip of activeClips) {
    if (clip.kind === 'music_sfx') continue;
    const cx = (clip.x / 100) * w;
    const cy = (clip.y / 100) * h;
    let animX = 0;
    let animY = 0;
    let animScale = 1;
    let animRot = 0;

    if (clip.animation === 'flutuar') {
      animY = Math.sin(timeSec * 3.2) * 12;
    } else if (clip.animation === 'pulsar') {
      animScale = 1 + Math.sin(timeSec * 4.5) * 0.1;
    } else if (clip.animation === 'girar') {
      animRot = timeSec * 1.4;
    } else if (clip.animation === 'quicar') {
      animY = -Math.abs(Math.sin(timeSec * 4.2)) * 18;
    } else if (clip.animation === 'deslizar') {
      const localT = Math.min(1, (timeSec - clip.startTime) / 0.8);
      animX = (1 - localT) * -90;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0.1, Math.min(1, clip.opacity));
    ctx.translate(cx + animX, cy + animY);
    ctx.rotate((clip.rotation * Math.PI) / 180 + animRot);
    ctx.scale(clip.scale * animScale, clip.scale * animScale);

    if (clip.kind === 'sticker') {
      drawStickerShape(ctx, clip.stickerId || 'estrela', clip.colorHex || '#F87171', 36);
    } else if (clip.kind === 'media_image' || clip.kind === 'media_video') {
      const img = clip.mediaUrl && imageCache ? imageCache.get(clip.mediaUrl) : undefined;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -75, -48, 150, 96);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-75, -48, 150, 96);
      } else if (clip.stickerId) {
        drawStickerShape(ctx, clip.stickerId, clip.colorHex || '#F87171', 38);
      } else {
        ctx.fillStyle = '#3F3F46';
        ctx.fillRect(-75, -45, 150, 90);
        ctx.strokeStyle = '#F87171';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-75, -45, 150, 90);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(clip.kind === 'media_video' ? 'VIDEO MP4' : 'MIDIA URL', 0, 5);
      }
    } else if (clip.kind === 'text') {
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.strokeText(clip.text || clip.label, 0, 0);
      ctx.fillStyle = clip.colorHex || '#FFFFFF';
      ctx.fillText(clip.text || clip.label, 0, 0);
    } else if (clip.kind === 'speech') {
      const txt = clip.text || '';
      ctx.font = '600 17px sans-serif';
      const padW = Math.min(w * 0.82, Math.max(180, ctx.measureText(txt).width + 32));
      ctx.fillStyle = 'rgba(24, 24, 27, 0.85)';
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 2;
      ctx.fillRect(-padW / 2, -22, padW, 44);
      ctx.strokeRect(-padW / 2, -22, padW, 44);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt.slice(0, 52), 0, 0);
    }

    if (selectedClipId && selectedClipId === clip.id) {
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-86, -54, 172, 108);
    }

    ctx.restore();
  }

  // Subtle corner film title badge
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(14, 12, 230, 24);
  ctx.fillStyle = '#FCA5A5';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`CINEMA ROCORP · ${movie.title.slice(0, 22)}`, 22, 24);
}

export function buildCinemaTheater(maxAniso = 4): CinemaTheaterData {
  const group = new THREE.Group();
  const colliders: AABBCollider[] = [];
  const stations: CinemaStation[] = [];
  const seatedBots: CinemaSeatedBot[] = [];
  const roamingBots: { avatar: RiggedAvatar; center: THREE.Vector3; radius: number }[] = [];

  const floorTex = createMarketFloorTexture(14, 18, maxAniso);
  const wallTex = createWarehouseWallTexture('#27272A', 6, 3, maxAniso);

  // Main Cinema Floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 56),
    new THREE.MeshStandardMaterial({ map: floorTex, color: '#52525B', roughness: 0.72 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Red Carpet Aisle down the middle
  const carpet = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.06, 46),
    new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.85 })
  );
  carpet.position.set(0, 0.03, 2);
  carpet.receiveShadow = true;
  group.add(carpet);

  // Theater Walls & Ceiling
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: '#3F3F46', roughness: 0.8 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(44, 16, 1), wallMat);
  backWall.position.set(0, 8, -27.5);
  group.add(backWall);

  const frontEntryWall = new THREE.Mesh(new THREE.BoxGeometry(44, 16, 1), wallMat);
  frontEntryWall.position.set(0, 8, 27.5);
  group.add(frontEntryWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1, 16, 56), wallMat);
  leftWall.position.set(-21.5, 8, 0);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1, 16, 56), wallMat);
  rightWall.position.set(21.5, 8, 0);
  group.add(rightWall);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 56),
    new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 15.8;
  group.add(ceiling);

  // Stage & Giant Cinema Television Screen
  const stage = new THREE.Mesh(
    new THREE.BoxGeometry(30, 1.2, 6),
    new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.65 })
  );
  stage.position.set(0, 0.6, -23.5);
  stage.receiveShadow = true;
  group.add(stage);
  colliders.push({ minX: -15, maxX: 15, minZ: -26.5, maxZ: -20.5, maxY: 1.2 });

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(25.6, 14.5, 0.7),
    new THREE.MeshStandardMaterial({ color: '#52525B', roughness: 0.45 })
  );
  frame.position.set(0, 8.6, -25.8);
  group.add(frame);

  // Light red side curtains framing the Cinema TV
  const curtainMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.8 });
  [-13.5, 13.5].forEach((cx) => {
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(1.8, 14.2, 1.1), curtainMat);
    curtain.position.set(cx, 8.6, -25.2);
    group.add(curtain);
  });

  // Live 16:9 Screen Canvas Texture
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 640;
  screenCanvas.height = 360;
  const screenCtx = screenCanvas.getContext('2d')!;
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 13.5),
    new THREE.MeshBasicMaterial({ map: screenTexture })
  );
  screenMesh.position.set(0, 8.6, -25.4);
  group.add(screenMesh);

  // Ceiling Projector & Warm Volumetric Cone
  const projectorBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.2, 2.8),
    new THREE.MeshStandardMaterial({ color: '#71717A', roughness: 0.4 })
  );
  projectorBox.position.set(0, 14.2, 12);
  group.add(projectorBox);

  const beamGeo = new THREE.ConeGeometry(8.2, 34, 16, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#FCA5A5',
    transparent: true,
    opacity: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const projectorBeam = new THREE.Mesh(beamGeo, beamMat);
  projectorBeam.position.set(0, 11.4, -6);
  projectorBeam.rotation.x = Math.PI / 2 - 0.14;
  group.add(projectorBeam);

  // Cinema Rows (Left & Right blocks of plush velvet red seats)
  const seatMat = new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.72 });
  const baseSeatMat = new THREE.MeshStandardMaterial({ color: '#27272A', roughness: 0.6 });
  const rowZPositions = [-14, -9.5, -5, -0.5];
  const seatXs = [-14, -10.5, -7, 7, 10.5, 14];

  rowZPositions.forEach((rz, rIdx) => {
    seatXs.forEach((sx, sIdx) => {
      const seat = new THREE.Group();
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.5), seatMat);
      cushion.position.y = 0.6;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.45, 0.38), seatMat);
      back.position.set(0, 1.25, 0.62);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 1.1), baseSeatMat);
      leg.position.y = 0.25;
      seat.add(cushion, back, leg);
      seat.position.set(sx, 0, rz);
      seat.castShadow = true;
      seat.receiveShadow = true;
      group.add(seat);

      colliders.push({
        minX: sx - 0.9,
        maxX: sx + 0.9,
        minZ: rz - 0.85,
        maxZ: rz + 0.85,
        maxY: 1.5,
      });

      // Place a few audience bots sitting & watching the film
      if ((rIdx === 1 && (sIdx === 1 || sIdx === 4)) || (rIdx === 2 && (sIdx === 2 || sIdx === 3))) {
        const botRig = buildHumanoidAvatar(
          {
            gender: (rIdx + sIdx) % 2 === 0 ? 'Masculino' : 'Feminino',
            skinColor: '#F3C6A5',
            hairColor: '#1E293B',
            hairStyle: sIdx % 2 === 0 ? 'curto' : 'longo',
            hat: sIdx === 1 ? 'bone_rocorp' : 'none',
            outfit: sIdx % 2 === 0 ? 'rocorp_azul' : 'jaqueta_alpina',
            accessory: 'oculos_escuros',
            pantsColor: '#27272A',
          },
          false
        );
        botRig.root.position.set(sx, 0.45, rz - 0.1);
        botRig.root.rotation.y = Math.PI;
        group.add(botRig.root);
        seatedBots.push({
          avatar: botRig,
          seatPos: new THREE.Vector3(sx, 0.45, rz - 0.1),
          yaw: Math.PI,
        });
      }
    });
  });

  // Lobby Popcorn & Ticket Counter (z = 16, x = -12)
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(8, 2.2, 2.6),
    new THREE.MeshStandardMaterial({ color: '#52525B', roughness: 0.5 })
  );
  counter.position.set(-12, 1.1, 16);
  group.add(counter);
  colliders.push({ minX: -16, maxX: -8, minZ: 14.7, maxZ: 17.3, maxY: 2.2 });

  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(8.3, 0.25, 2.9),
    new THREE.MeshStandardMaterial({ color: '#F87171', roughness: 0.4 })
  );
  counterTop.position.set(-12, 2.25, 16);
  group.add(counterTop);

  // Interactive Station 1: Editor de Filme
  const buildStation = (
    id: 'editor' | 'tv_select',
    x: number,
    z: number,
    colorHex: string,
    label: string,
    actionText: string
  ) => {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 1.2, 12),
      new THREE.MeshStandardMaterial({ color: '#3F3F46', roughness: 0.45 })
    );
    ped.position.set(x, 0.6, z);
    group.add(ped);

    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.55,
      })
    );
    marker.position.set(x, 2.35, z);
    group.add(marker);

    stations.push({
      id,
      label,
      actionText,
      position: new THREE.Vector3(x, 0, z),
      markerMesh: marker,
    });
  };

  buildStation(
    'editor',
    -6.5,
    8.5,
    '#F87171',
    'Estação Editor de Filme',
    'Abrir Editor de Filme (E)'
  );
  buildStation(
    'tv_select',
    6.5,
    8.5,
    '#FFFFFF',
    'TV / Projetor do Cinema',
    'Escolher Filme na Tela (E)'
  );

  // Roaming Lobby Bots
  for (let b = 0; b < 3; b++) {
    const bot = buildHumanoidAvatar(
      {
        gender: b % 2 === 0 ? 'Feminino' : 'Masculino',
        skinColor: b === 1 ? '#D89E72' : '#F3C6A5',
        hairColor: '#2B1F1A',
        hairStyle: b % 2 === 0 ? 'coque' : 'curto',
        hat: b === 2 ? 'cartola_2016' : 'none',
        outfit: b === 0 ? 'terno_gerente' : 'rocorp_azul',
        accessory: 'none',
        pantsColor: '#1E293B',
      },
      false
    );
    const cx = (b - 1) * 8;
    const cz = 14;
    bot.root.position.set(cx, 0, cz);
    group.add(bot.root);
    roamingBots.push({
      avatar: bot,
      center: new THREE.Vector3(cx, 0, cz),
      radius: 6,
    });
  }

  // Side Wall Warm Sconce Lights
  [-19.5, 19.5].forEach((wx) => {
    [-16, -4, 8, 18].forEach((wz) => {
      const sconce = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 1.2, 0.6),
        new THREE.MeshStandardMaterial({
          color: '#FCA5A5',
          emissive: '#F87171',
          emissiveIntensity: 0.7,
        })
      );
      sconce.position.set(wx > 0 ? 20.8 : -20.8, 5.2, wz);
      group.add(sconce);
    });
  });

  return {
    group,
    colliders,
    bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 26 },
    screenCanvas,
    screenCtx,
    screenTexture,
    stations,
    seatedBots,
    roamingBots,
    projectorBeam,
  };
}
