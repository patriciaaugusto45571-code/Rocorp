import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createStudTexture(baseColor: string, repeatX = 1, repeatY = 1, maxAniso = 4): THREE.CanvasTexture {
  const key = `stud_${baseColor}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle plastic bevel border
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 126);

  // 2x2 classic 2016 plastic studs
  const positions = [
    [32, 32],
    [96, 32],
    [32, 96],
    [96, 96],
  ];
  for (const [cx, cy] of positions) {
    // Drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 3, 18, 0, Math.PI * 2);
    ctx.fill();

    // Stud body
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    // Highlight rim
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();

    // Inner subtle ring
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 0.9);
    ctx.stroke();
  }

  return finalizeTexture(key, canvas, repeatX, repeatY, maxAniso);
}

export function createMarketFloorTexture(repeatX = 16, repeatY = 14, maxAniso = 4): THREE.CanvasTexture {
  const key = `market_floor_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(0, 0, 256, 256);

  // Checkerboard polished ceramic stone tiles
  const tileColors = ['#E8ECEF', '#DCE2E8'];
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      ctx.fillStyle = tileColors[(x + y) % 2];
      ctx.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);

      // Subtle mineral flecks
      ctx.fillStyle = 'rgba(100,116,139,0.08)';
      for (let i = 0; i < 16; i++) {
        const fx = x * 128 + 10 + ((i * 37) % 108);
        const fy = y * 128 + 10 + ((i * 53) % 108);
        ctx.fillRect(fx, fy, 4, 4);
      }
    }
  }

  // Grout lines
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  return finalizeTexture(key, canvas, repeatX, repeatY, maxAniso);
}

export function createWarehouseWallTexture(baseHex = '#CBD5E1', repeatX = 6, repeatY = 2, maxAniso = 4): THREE.CanvasTexture {
  const key = `warehouse_wall_${baseHex}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Corrugated steel vertical ribs
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 6, 0, 4, 256);
  }

  // Horizontal structural seam
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.fillRect(0, 124, 256, 6);

  return finalizeTexture(key, canvas, repeatX, repeatY, maxAniso);
}

export function createWoodTexture(baseHex = '#9A6338', repeatX = 1, repeatY = 1, maxAniso = 4): THREE.CanvasTexture {
  const key = `wood_${baseHex}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = 'rgba(30,15,5,0.3)';
    ctx.fillRect(0, y + 30, 256, 2);

    // Grain streaks
    ctx.fillStyle = 'rgba(40,20,5,0.12)';
    for (let g = 0; g < 6; g++) {
      const gx = (g * 47 + y) % 220;
      ctx.fillRect(gx, y + 6 + (g % 3) * 7, 36, 2);
    }
  }

  return finalizeTexture(key, canvas, repeatX, repeatY, maxAniso);
}

export function createBrickTexture(brickHex = '#991B1B', mortarHex = '#D6D3D1', repeatX = 2, repeatY = 2, maxAniso = 4): THREE.CanvasTexture {
  const key = `brick_${brickHex}_${mortarHex}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = brickHex;
      ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, 4);
    }
  }

  return finalizeTexture(key, canvas, repeatX, repeatY, maxAniso);
}

export function createSwissBannerTexture(label: string, bgHex = '#DC2626', maxAniso = 4): THREE.CanvasTexture {
  const key = `swiss_banner_${label}_${bgHex}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  // Clean border trim
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);

  // Swiss cross emblem on left
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(46, 40, 22, 80);
  ctx.fillRect(17, 69, 80, 22);

  // Sign text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 118, 82);

  const tex = finalizeTexture(key, canvas, 1, 1, maxAniso);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createProductShelfTexture(palette: string[], maxAniso = 4): THREE.CanvasTexture {
  const key = `shelf_products_${palette.join('_')}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 256, 128);

  // Draw crisp packaged goods boxes (Swiss chocolate, milk cartons, cereal, cheese)
  for (let i = 0; i < 8; i++) {
    const x = i * 32 + 3;
    const h = 76 + ((i * 19) % 34);
    const y = 124 - h;
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(x, y, 26, h);

    // Label band on package
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 3, y + 14, 20, 18);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(x + 11, y + 17, 4, 12);
    ctx.fillRect(x + 7, y + 21, 12, 4);
  }

  return finalizeTexture(key, canvas, 1, 1, maxAniso);
}

export function createGrassGroundTexture(baseHex = '#3E7B3B', accentHex = '#4B8E44', repeatX = 24, repeatY = 24, maxAniso = 4): THREE.CanvasTexture {
  const key = `grass_${baseHex}_${accentHex}_${repeatX}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 180; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const w = 6 + (i % 10);
    ctx.fillStyle = i % 2 === 0 ? accentHex : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, w, w);
  }

  return finalizeTexture(key, canvas, repeatX, repeatY, maxAniso);
}

export function createRoadAsphaltTexture(repeatX = 1, repeatY = 12, maxAniso = 4): THREE.CanvasTexture {
  const key = `asphalt_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  // Grain
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect((i * 59) % 256, (i * 97) % 256, 3, 3);
  }

  // Side white stripes & dashed center line
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(10, 0, 8, 256);
  ctx.fillRect(238, 0, 8, 256);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(124, 16, 8, 96);
  ctx.fillRect(124, 144, 8, 96);

  return finalizeTexture(key, canvas, repeatX, repeatY, maxAniso);
}

export function createStoneTexture(baseHex = '#78716C', repeatX = 4, repeatY = 4, maxAniso = 4): THREE.CanvasTexture {
  const key = `stone_${baseHex}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = (x + y) % 128 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(x + 3, y + 3, 58, 58);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, 62, 62);
    }
  }

  return finalizeTexture(key, canvas, repeatX, repeatY, maxAniso);
}

export function createTimberFrameTexture(woodHex = '#5C3A21', plasterHex = '#EAE2D0', maxAniso = 4): THREE.CanvasTexture {
  const key = `timber_${woodHex}_${plasterHex}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = plasterHex;
  ctx.fillRect(0, 0, 256, 256);

  // Beams frame
  ctx.fillStyle = woodHex;
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillRect(0, 234, 256, 22);
  ctx.fillRect(0, 0, 22, 256);
  ctx.fillRect(234, 0, 22, 256);
  ctx.fillRect(118, 0, 20, 256);
  ctx.fillRect(0, 118, 256, 20);

  // Diagonal bracing
  ctx.strokeStyle = woodHex;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(20, 20);
  ctx.lineTo(120, 120);
  ctx.moveTo(236, 20);
  ctx.lineTo(136, 120);
  ctx.stroke();

  return finalizeTexture(key, canvas, 1, 1, maxAniso);
}
