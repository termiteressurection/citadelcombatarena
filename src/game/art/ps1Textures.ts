import * as THREE from 'three';
import { patchCurvedMaterial } from './curvature';

export type Ps1TexKind =
  | 'sand'
  | 'stone'
  | 'flagstone'
  | 'bronze'
  | 'tunic'
  | 'banner'
  | 'wood'
  | 'water'
  | 'rune'
  | 'roof'
  | 'plaster'
  | 'cobble'
  | 'grid'
  | 'circuit'
  | 'conduit'
  | 'holo'
  | 'ps1_face'
  | 'ps1_outfit_exec'
  | 'ps1_outfit_arch'
  | 'ps1_outfit_media'
  | 'ps1_outfit_scratch';

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const cache = new Map<Ps1TexKind, THREE.CanvasTexture | null>();

function hash2(x: number, y: number, seed = 1337): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function bayerPick(x: number, y: number, t: number): number {
  const b = BAYER4[(y & 3) * 4 + (x & 3)] / 16;
  return t > b ? 1 : 0;
}

function clamp255(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n | 0;
}

function buildCanvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function fillDither(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pixelFn: (x: number, y: number) => [number, number, number],
) {
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixelFn(x, y);
      const i = (y * w + x) * 4;
      // Slight PS1 15-bit color quantization feel
      d[i] = clamp255(r) & 0xf8;
      d[i + 1] = clamp255(g) & 0xf8;
      d[i + 2] = clamp255(b) & 0xf8;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function createTexture(kind: Ps1TexKind): THREE.CanvasTexture | null {
  switch (kind) {
    case 'sand':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const n = hash2(x, y, 17);
          const rake = Math.sin((y + Math.sin(x * 0.25) * 1.5) * 0.48) * 0.5 + 0.5;
          const pebble = hash2(x >> 1, y >> 1, 91) > 0.94 ? 1 : 0;
          const dark = bayerPick(x, y, 0.35 + rake * 0.25 + n * 0.25);
          if (pebble) return [124, 100, 74];
          return dark ? [102, 78, 56] : [76, 56, 42];
        });
      });

    case 'stone':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const row = Math.floor(y / 16);
          const offset = (row % 2) * 16;
          const bx = (x + offset) % 32;
          const by = y % 16;
          if (by === 0 || bx === 0) return [34, 28, 46]; // deep mortar
          if (by === 1 || bx === 1) return [118, 108, 134]; // bevel highlight
          if (by === 15 || bx === 31) return [46, 38, 62]; // bottom/right shadow
          const blockNoise = hash2(row, Math.floor((x + offset) / 32), 55);
          const grit = hash2(x, y, 203);
          const hi = bayerPick(x, y, 0.35 + blockNoise * 0.25 + grit * 0.3);
          return hi ? [98, 88, 114] : [74, 66, 90];
        });
      });

    case 'flagstone':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const tileX = x % 32, tileY = y % 32;
          const seam = tileX === 0 || tileY === 0;
          const goldTrim = (x % 64 === 1 && y % 4 !== 0) || (y % 64 === 1 && x % 4 !== 0);
          if (seam) return [22, 16, 36];
          if (goldTrim) return [142, 108, 44];
          const tint = hash2(Math.floor(x / 32), Math.floor(y / 32), 77);
          const speck = hash2(x, y, 409);
          const pick = bayerPick(x, y, 0.3 + tint * 0.35 + speck * 0.25);
          return pick ? [64, 54, 86] : [46, 38, 66];
        });
      });

    case 'bronze':
      return buildCanvas(32, 32, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const rivet = (x === 3 || x === 28) && (y === 3 || y === 28);
          if (rivet) return [248, 214, 128];
          if (x === 0 || y === 0) return [196, 148, 64];
          if (x === w - 1 || y === h - 1) return [56, 40, 20];
          const gleam = Math.sin((x + y * 0.5) * 0.28) * 0.5 + 0.5;
          const dither = bayerPick(x, y, 0.25 + gleam * 0.6);
          return dither ? [184, 138, 58] : [116, 82, 34];
        });
      });

    case 'tunic':
      return buildCanvas(32, 32, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const strap = Math.abs(x - y) <= 1 || y === 24 || y === 25;
          if (strap) return [98, 74, 48];
          const weave = ((x + y) & 1) === 0 ? 0.65 : 0.35;
          const n = hash2(x, y, 811);
          const pick = bayerPick(x, y, weave * 0.6 + n * 0.35);
          return pick ? [198, 192, 214] : [148, 142, 168];
        });
      });

    case 'banner':
      return buildCanvas(32, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          if (x <= 2 || x >= w - 3 || y === 2 || y === h - 4) return [214, 164, 62];
          if (Math.abs(x - 16) + Math.abs(y - 26) < 7 && (Math.abs(x - 16) + Math.abs(y - 26)) >= 4) {
            return [224, 178, 72];
          }
          const fold = Math.sin(x * 0.6) * 0.5 + 0.5;
          const pick = bayerPick(x, y, 0.3 + fold * 0.5);
          return pick ? [154, 24, 46] : [104, 16, 34];
        });
      });

    case 'wood':
      return buildCanvas(32, 32, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const ring = Math.sin(x * 0.7 + Math.sin(y * 0.25) * 1.4) * 0.5 + 0.5;
          const grit = hash2(x, y >> 2, 307);
          const pick = bayerPick(x, y, 0.25 + ring * 0.5 + grit * 0.2);
          return pick ? [108, 70, 42] : [68, 42, 24];
        });
      });

    case 'water':
      return buildCanvas(32, 32, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const wave = Math.sin((x + y * 0.7) * 0.45) * 0.5 + 0.5;
          const sparkle = hash2(x, y, 919) > 0.92 ? 1 : 0;
          if (sparkle) return [156, 248, 255];
          const pick = bayerPick(x, y, 0.2 + wave * 0.65);
          return pick ? [52, 168, 198] : [26, 84, 128];
        });
      });

    case 'rune':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const border = x < 3 || x >= w - 3 || y < 3 || y >= h - 3;
          if (border) return [124, 112, 148];
          const rowBand = y > 10 && y < h - 10 && y % 6 === 0 && x > 8 && x < w - 8;
          if (rowBand && hash2(Math.floor(x / 3), y, 613) > 0.35) return [88, 210, 232];
          const crack = Math.abs(x - 22 - Math.floor(Math.sin(y * 0.22) * 3)) === 0 && y > 16;
          if (crack) return [24, 18, 34];
          const pick = bayerPick(x, y, 0.35 + hash2(x, y, 501) * 0.45);
          return pick ? [74, 66, 92] : [52, 46, 68];
        });
      });

    case 'roof':
      return buildCanvas(32, 32, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const ridge = x % 8;
          const overlap = y % 8 === 0;
          if (overlap || ridge === 0) return [84, 32, 22];
          if (ridge === 1) return [178, 86, 52];
          const n = hash2(x, y, 711);
          return bayerPick(x, y, 0.35 + (ridge / 8) * 0.35 + n * 0.25) ? [154, 66, 38] : [122, 48, 28];
        });
      });

    case 'plaster':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const timber = x < 4 || x >= w - 4 || y < 5 || y >= h - 5;
          if (timber) return [72, 46, 28];
          const speck = hash2(x, y, 277);
          const pick = bayerPick(x, y, 0.4 + speck * 0.35);
          return pick ? [196, 174, 146] : [164, 142, 118];
        });
      });

    case 'cobble':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const row = Math.floor(y / 12);
          const ox = (row % 2) * 8;
          const bx = (x + ox) % 16;
          const by = y % 12;
          if (bx === 0 || by === 0) return [32, 24, 38];
          if (bx === 1 || by === 1) return [124, 108, 122];
          const shade = hash2(row, Math.floor((x + ox) / 16), 901);
          return bayerPick(x, y, 0.3 + shade * 0.4 + hash2(x, y, 19) * 0.2) ? [98, 84, 96] : [76, 64, 78];
        });
      });

    case 'grid':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const major = x < 2 || y < 2;
          if (major) return [54, 226, 248];
          const sub = x % 32 === 0 || y % 32 === 0;
          if (sub) return [28, 104, 152];
          const pulse = (x === 16 && y % 8 < 3) || (y === 16 && x % 8 < 3);
          if (pulse && hash2(x >> 2, y >> 2, 709) > 0.45) return [42, 138, 178];
          const grit = hash2(x, y, 313);
          return bayerPick(x, y, 0.25 + grit * 0.35) ? [14, 14, 30] : [8, 8, 20];
        });
      });

    case 'circuit':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const traceX = x % 16;
          const traceY = y % 16;
          const slotSeed = hash2(Math.floor(x / 8), Math.floor(y / 6), 443);
          const litWin = traceY >= 2 && traceY <= 4 && traceX >= 3 && traceX <= 6 && slotSeed > 0.56;
          if (litWin) {
            if (slotSeed > 0.86) return [248, 82, 212];
            if (slotSeed > 0.72) return [250, 198, 84];
            return [62, 234, 248];
          }
          const busLine = traceX === 0 || (traceY === 0 && hash2(Math.floor(x / 16), Math.floor(y / 16), 211) > 0.5);
          if (busLine) return [28, 78, 118];
          return bayerPick(x, y, 0.3 + hash2(x, y, 97) * 0.3) ? [18, 18, 36] : [10, 10, 24];
        });
      });

    case 'conduit':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          if (y === 6 || y === 7 || y === h - 7 || y === h - 8) return [56, 232, 248];
          if (x % 32 === 0 && y > 8 && y < h - 8) return [40, 168, 204];
          const seam = y % 16 === 0 || (x + (Math.floor(y / 16) % 2) * 16) % 32 === 0;
          if (seam) return [12, 16, 32];
          return bayerPick(x, y, 0.35 + hash2(x, y, 509) * 0.35) ? [30, 34, 56] : [20, 22, 40];
        });
      });

    case 'holo':
      return buildCanvas(64, 32, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const border = x < 2 || x >= w - 2 || y < 2 || y >= h - 2;
          if (border) return [64, 238, 250];
          const scan = y % 2 === 0;
          const bar = y >= 7 && y <= 23 && x >= 6 && x <= w - 7;
          if (bar) {
            const cell = hash2(Math.floor(x / 4), Math.floor(y / 4), 881);
            if (cell > 0.52) return scan ? [248, 78, 212] : [250, 200, 92];
          }
          return scan ? [22, 14, 42] : [14, 10, 28];
        });
      });

    case 'ps1_face':
      return buildCanvas(32, 32, (ctx, w, h) => {
        // Cylindrical front-centered UV (u=0.5 / x=16 is front center of face!)
        fillDither(ctx, w, h, (x, y) => {
          const frontBand = x >= 9 && x <= 22 && y >= 5 && y <= 29;
          const backHair = x < 8 || x > 23 || y < 5;
          if (backHair) {
            const hairShade = bayerPick(x, y, 0.35 + (y / h) * 0.25 + hash2(x, y, 13) * 0.25);
            return hairShade ? [38, 32, 62] : [20, 18, 38];
          }
          if (!frontBand) return [110, 114, 148];
          // Classic 1998 MGS/Vagrant Story shaded angular skin + deep brow & cheekbone shadows
          const browShadow = y >= 9 && y <= 12 && x >= 11 && x <= 20;
          const eyeSocket = y >= 13 && y <= 14 && ((x >= 11 && x <= 14) || (x >= 17 && x <= 20));
          const pupil = y === 13 && (x === 13 || x === 18);
          const noseBridge = x === 15 || x === 16 ? (y >= 13 && y <= 19) : false;
          const mouthLine = y === 23 && x >= 14 && x <= 17;
          const jawShadow = y >= 25 || x === 9 || x === 22;
          if (pupil) return [16, 18, 30];
          if (eyeSocket || browShadow) return [72, 76, 114];
          if (mouthLine) return [92, 86, 122];
          if (noseBridge) return bayerPick(x, y, 0.72) ? [220, 224, 244] : [188, 194, 220];
          if (jawShadow) return bayerPick(x, y, 0.45) ? [126, 130, 168] : [96, 100, 138];
          const midShade = bayerPick(x, y, 0.55 + hash2(x, y, 31) * 0.2);
          return midShade ? [196, 200, 226] : [156, 162, 194];
        });
      });

    case 'ps1_outfit_exec':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const centerLine = Math.abs(x - 32) <= 1;
          const harness = Math.abs(x - y) <= 2 || Math.abs(x + y - 63) <= 2;
          const rivet = (x % 16 === 3 && y % 16 === 3);
          const neonSeam = y === 12 || y === 46 || centerLine;
          if (rivet) return [242, 178, 86];
          if (neonSeam) return [248, 134, 60];
          if (harness) return bayerPick(x, y, 0.6) ? [94, 66, 52] : [58, 40, 32];
          const plate = bayerPick(x, y, 0.35 + ((y % 16) / 16) * 0.3 + hash2(x, y, 71) * 0.2);
          return plate ? [62, 54, 80] : [36, 30, 52];
        });
      });

    case 'ps1_outfit_arch':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const pleat = x % 8 === 0;
          const brocade = Math.abs(x - 32) === 3 || Math.abs(x - 32) === 4 || y === 48 || y === 49;
          const buckle = y >= 42 && y <= 46 && x >= 28 && x <= 36;
          if (buckle || brocade) return bayerPick(x, y, 0.65) ? [250, 202, 94] : [176, 130, 48];
          if (pleat) return [24, 18, 44];
          const vel = bayerPick(x, y, 0.4 + Math.sin(x * 0.4) * 0.15 + hash2(x, y, 89) * 0.2);
          return vel ? [74, 58, 118] : [46, 36, 82];
        });
      });

    case 'ps1_outfit_media':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const diagLapel = Math.abs((x - 32) + (y - 16) * 0.45) <= 2;
          const piping = y === 10 || y === 44 || diagLapel;
          if (piping) return (x + y) % 6 < 3 ? [248, 82, 214] : [64, 240, 250];
          const belt = y >= 41 && y <= 43;
          if (belt) return [24, 20, 42];
          const silk = bayerPick(x, y, 0.4 + ((x + y) % 16) * 0.025 + hash2(x, y, 97) * 0.2);
          return silk ? [58, 66, 112] : [34, 38, 72];
        });
      });

    case 'ps1_outfit_scratch':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const patchSeam = x % 20 === 0 || y % 18 === 0;
          const strap = y === 38 || y === 39 || (x >= 18 && x <= 20 && y < 40);
          if (strap) return [74, 248, 160];
          if (patchSeam) return [18, 22, 32];
          const weave = bayerPick(x, y, 0.38 + hash2(x >> 2, y >> 2, 113) * 0.28 + hash2(x, y, 223) * 0.22);
          return weave ? [44, 64, 72] : [26, 38, 46];
        });
      });
  }
}

export function getPs1Texture(kind: Ps1TexKind): THREE.CanvasTexture | null {
  if (!cache.has(kind)) cache.set(kind, createTexture(kind));
  return cache.get(kind) ?? null;
}

export function cloneTex(tex: THREE.CanvasTexture | null, rx: number, ry: number): THREE.CanvasTexture | null {
  if (!tex) return null;
  const c = tex.clone();
  c.repeat.set(rx, ry);
  c.magFilter = THREE.NearestFilter;
  c.minFilter = THREE.NearestFilter;
  c.generateMipmaps = false;
  c.colorSpace = THREE.SRGBColorSpace;
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.needsUpdate = true;
  return c;
}

export function makePs1Material(opts: {
  color: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  curved?: boolean;
  ps1Snap?: boolean;
}): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: opts.color,
    map: opts.map ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    flatShading: true,
    dithering: true,
  });
  if (opts.curved !== false) patchCurvedMaterial(mat, Boolean(opts.ps1Snap));
  return mat;
}
