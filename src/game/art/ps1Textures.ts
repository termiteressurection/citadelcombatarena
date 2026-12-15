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
  | 'ps1_face_scar'
  | 'ps1_face_paint'
  | 'ps1_face_circuit'
  | 'ps1_face_freckles'
  | 'ps1_face_stern'
  | 'ps1_jeans'
  | 'ps1_outfit_exec'
  | 'ps1_outfit_arch'
  | 'ps1_outfit_media'
  | 'ps1_outfit_scratch'
  | 'weapon_steel'
  | 'weapon_circuit'
  | 'weapon_gold'
  | 'weapon_obsidian'
  | 'weapon_grip'
  | 'shield_boss'
  | 'armor_plate'
  | 'armor_leather'
  | 'armor_cape'
  | 'marble_silicon'
  | 'building_tower'
  | 'building_tenement'
  | 'building_spire'
  | 'building_podium';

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

function buildFaceCanvas(variant: 'classic' | 'scarred' | 'warpaint' | 'circuit' | 'freckled' | 'stern') {
  return buildCanvas(32, 32, (ctx, w, h) => {
    fillDither(ctx, w, h, (x, y) => {
      const isBackHair = y < 5 || x < 8 || x > 23;
      const sideburn = (x === 8 || x === 23) && y >= 5 && y <= 19;
      if (isBackHair || sideburn) {
        const hShade = bayerPick(x, y, 0.4 + (y / h) * 0.25 + hash2(x, y, 13) * 0.25);
        return hShade ? [68, 52, 46] : [38, 28, 26];
      }
      const browY = variant === 'stern' ? 11 : 10;
      const browArch = (y === browY || (variant === 'stern' && y === 10)) && ((x >= 11 && x <= 14) || (x >= 17 && x <= 20));
      const eyeSocket = y >= 11 && y <= 14 && ((x >= 11 && x <= 14) || (x >= 17 && x <= 20));
      const sclera = y === 13 && ((x === 11 || x === 14) || (x === 17 || x === 20));
      const iris = y === 13 && (x === 12 || x === 13 || x === 18 || x === 19);
      const noseBridge = (x === 15 || x === 16) && y >= 12 && y <= 18;
      const noseShadow = y === 19 && (x === 15 || x === 16);
      const mouthLine = y === 23 && x >= 14 && x <= 17;
      const lipShadow = y === 24 && (x === 15 || x === 16);
      const cheekShadow = (x === 9 || x === 10 || x === 21 || x === 22) && y >= 15 && y <= 26;
      const chinShade = y >= 27;

      // Per-preset facial markings
      if (variant === 'scarred' && y >= 10 && y <= 21 && Math.abs((x - 18) - Math.round((y - 10) * 0.35)) === 0) {
        return y === 13 ? [210, 88, 92] : [168, 72, 74];
      }
      if (variant === 'warpaint' && y >= 16 && y <= 18 && ((x >= 10 && x <= 13) || (x >= 18 && x <= 21))) {
        return y === 17 ? [232, 78, 178] : [168, 42, 128];
      }
      if (variant === 'circuit' && ((y === 16 && (x === 11 || x === 12 || x === 19 || x === 20)) || (x === 10 && y >= 17 && y <= 21) || (x === 21 && y >= 17 && y <= 21))) {
        return [84, 240, 255];
      }
      if (variant === 'freckled' && y >= 15 && y <= 19 && x >= 11 && x <= 20 && hash2(x, y, 709) > 0.72) {
        return [168, 110, 82];
      }

      if (browArch) return variant === 'stern' ? [28, 20, 22] : [42, 30, 26];
      if (iris) return variant === 'circuit' ? [48, 224, 255] : [28, 26, 36];
      if (sclera) return [228, 224, 218];
      if (eyeSocket) return variant === 'stern' ? [126, 92, 76] : [156, 118, 96];
      if (noseShadow || lipShadow) return [154, 112, 92];
      if (mouthLine) return [132, 86, 74];
      if (noseBridge) return bayerPick(x, y, 0.78) ? [242, 210, 178] : [224, 184, 150];
      if (chinShade || cheekShadow) {
        const darkMul = variant === 'stern' ? 0.85 : 1.0;
        return bayerPick(x, y, 0.48)
          ? [Math.round(196 * darkMul), Math.round(152 * darkMul), Math.round(120 * darkMul)]
          : [Math.round(168 * darkMul), Math.round(126 * darkMul), Math.round(98 * darkMul)];
      }
      const skinPick = bayerPick(x, y, 0.56 + hash2(x, y, 31) * 0.18);
      return skinPick ? [234, 196, 162] : [214, 172, 138];
    });
  });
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
          const row = Math.floor(y / 32);
          const ox = (row % 2) * 16;
          const bx = (x + ox) % 32;
          const by = y % 32;
          // Muted pewter-slate courtyard slabs with gentle antique-brass inlay
          if (y === 1 || x === 1) return [136, 114, 74];
          if ((y === 2 || x === 2) && (x + y) % 4 !== 0) return [64, 78, 92];
          // Recessed mortar joints
          if (bx === 0 || by === 0) return [38, 42, 54];
          // Subtle bevel highlight & shadow
          if (bx === 1 || by === 1) return [88, 96, 112];
          if (bx === 31 || by === 31) return [44, 50, 62];
          const slabHash = hash2(row, Math.floor((x + ox) / 32), 313);
          const grain = hash2(x, y, 709);
          const t = 0.28 + slabHash * 0.36 + grain * 0.24;
          if (bayerPick(x, y, t)) return slabHash > 0.5 ? [68, 75, 90] : [60, 66, 80];
          return [52, 58, 72];
        });
      });

    case 'circuit':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const col = Math.floor(x / 16);
          const fl = Math.floor(y / 16);
          const fx = x % 16;
          const fy = y % 16;
          // Architectural stone & bronze mullions
          if (fx === 0 || fy === 0) return [70, 62, 56];
          const winSeed = hash2(col * 3 + Math.floor(fx / 5), fl, 443);
          // Clustered warm amber interior window slits + muted teal glass
          const isSlit = fy >= 5 && fy <= 9 && fx >= 4 && fx <= 11 && fx !== 7 && fx !== 8;
          if (isSlit && winSeed > 0.42) {
            if (winSeed > 0.88) return [92, 174, 184];
            return bayerPick(x, y, 0.72) ? [234, 182, 104] : [188, 138, 72];
          }
          const masonry = bayerPick(x, y, 0.34 + hash2(x, y, 97) * 0.28);
          return masonry ? [38, 43, 66] : [28, 32, 50];
        });
      });

    case 'conduit':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const seam = y % 16 === 0 || (x + (Math.floor(y / 16) % 2) * 16) % 32 === 0;
          if (seam) return [20, 23, 38];
          if (y === 6 || y === h - 7) return [168, 130, 70];
          if (y === 7 || y === h - 8) return [74, 139, 156];
          return bayerPick(x, y, 0.36 + hash2(x, y, 509) * 0.3) ? [50, 56, 82] : [38, 43, 64];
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
      return buildFaceCanvas('classic');

    case 'ps1_face_scar':
      return buildFaceCanvas('scarred');

    case 'ps1_face_paint':
      return buildFaceCanvas('warpaint');

    case 'ps1_face_circuit':
      return buildFaceCanvas('circuit');

    case 'ps1_face_freckles':
      return buildFaceCanvas('freckled');

    case 'ps1_face_stern':
      return buildFaceCanvas('stern');

    case 'ps1_jeans':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const outseam = x === 15 || x === 48;
          const crease = Math.abs(Math.sin(y * 0.25 + x * 0.15)) > 0.9;
          const cuff = y <= 4 || y >= h - 4;
          const pocket = (y >= 44 && y <= 55) && (x === 22 || x === 41);
          if (cuff) return [124, 132, 148];
          if (outseam || pocket) return [106, 112, 130];
          const knee = y >= 22 && y <= 38 ? 0.16 : 0;
          const weave = bayerPick(x, y, 0.44 + knee + (crease ? 0.12 : 0) + hash2(x, y, 311) * 0.2);
          return weave ? [208, 214, 228] : [164, 172, 190];
        });
      });

    case 'ps1_outfit_exec':
      return buildCanvas(64, 64, (ctx, w, h) => {
        // Leon Kennedy / RPD tactical open jacket over dark ribbed vest & pale undershirt collar
        fillDither(ctx, w, h, (x, y) => {
          const distC = Math.abs(x - 32);
          const shirtV = y >= 48 && distC <= Math.max(2, Math.floor((y - 46) * 0.35));
          const innerVest = distC <= 8;
          const lapel = distC >= 9 && distC <= 11;
          const pocket = (y >= 26 && y <= 36) && ((x >= 13 && x <= 19) || (x >= 44 && x <= 50));
          const harness = y === 38 || y === 39 || Math.abs(x - 16) <= 1 || Math.abs(x - 48) <= 1;
          if (shirtV) return [224, 226, 232];
          if (lapel) return [236, 170, 96];
          if (harness) return [72, 64, 62];
          if (innerVest) return bayerPick(x, y, (y % 4 === 0 ? 0.65 : 0.32)) ? [66, 72, 86] : [42, 46, 58];
          if (pocket) return [114, 108, 118];
          const jShade = bayerPick(x, y, 0.45 + Math.sin(y * 0.22) * 0.12 + hash2(x, y, 71) * 0.2);
          return jShade ? [196, 198, 208] : [152, 156, 168];
        });
      });

    case 'ps1_outfit_arch':
      return buildCanvas(64, 64, (ctx, w, h) => {
        // Harry Mason open detective coat over dark buttoned vest & pale collared shirt
        fillDither(ctx, w, h, (x, y) => {
          const distC = Math.abs(x - 32);
          const collar = y >= 50 && distC <= Math.max(2, Math.floor((y - 48) * 0.4));
          const innerVest = distC <= 8;
          const brassBtn = distC <= 1 && (y === 24 || y === 34 || y === 44);
          const lapelEdge = distC === 9 || distC === 10;
          const hemTrim = y <= 5;
          if (collar) return [232, 228, 218];
          if (brassBtn || hemTrim) return [238, 196, 102];
          if (lapelEdge) return [124, 98, 72];
          if (innerVest) return bayerPick(x, y, 0.4 + hash2(x, y, 47) * 0.2) ? [78, 74, 88] : [48, 46, 58];
          const fabric = bayerPick(x, y, 0.45 + Math.sin(x * 0.3) * 0.1 + hash2(x, y, 89) * 0.22);
          return fabric ? [214, 206, 194] : [172, 162, 150];
        });
      });

    case 'ps1_outfit_media':
      return buildCanvas(64, 64, (ctx, w, h) => {
        // Claire Redfield / Lara Croft fitted open vest & top with strap & trim
        fillDither(ctx, w, h, (x, y) => {
          const distC = Math.abs(x - 32);
          const innerTank = distC <= 7 || y >= 52;
          const strap = Math.abs(x - y * 0.65 - 12) <= 1.5;
          const seam = distC === 8 || y === 42;
          if (strap) return [84, 64, 52];
          if (seam) return [228, 114, 198];
          if (innerTank) return bayerPick(x, y, 0.55 + hash2(x, y, 59) * 0.15) ? [226, 224, 232] : [192, 192, 204];
          const vest = bayerPick(x, y, 0.46 + Math.sin((x + y) * 0.18) * 0.12 + hash2(x, y, 97) * 0.2);
          return vest ? [196, 192, 208] : [152, 148, 166];
        });
      });

    case 'ps1_outfit_scratch':
      return buildCanvas(64, 64, (ctx, w, h) => {
        // Silent Hill weathered survival parka over zippered front & pale tee
        fillDither(ctx, w, h, (x, y) => {
          const distC = Math.abs(x - 32);
          const zipper = distC <= 1 && y < 48;
          const tee = y >= 48 && distC <= Math.max(2, Math.floor((y - 46) * 0.38));
          const strap = y === 36 || y === 37 || (y >= 16 && y <= 24 && (distC === 12 || distC === 13));
          const seam = x % 24 === 0 || y === 12;
          if (tee) return [220, 226, 224];
          if (zipper) return [208, 212, 218];
          if (strap) return [92, 214, 156];
          if (seam) return [86, 94, 96];
          const weave = bayerPick(x, y, 0.44 + hash2(x >> 2, y >> 2, 113) * 0.24 + hash2(x, y, 223) * 0.2);
          return weave ? [192, 202, 198] : [148, 158, 154];
        });
      });

    case 'weapon_steel':
      return buildCanvas(32, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const dCenter = Math.abs(x - 15.5);
          // Razor-bright outer cutting edges
          if (dCenter >= 11.5) return bayerPick(x, y, 0.78) ? [248, 252, 255] : [214, 228, 246];
          // Chamfer shoulder highlight
          if (dCenter >= 7.5 && dCenter < 9.5) return [188, 204, 228];
          // Recessed dark fuller channel in center
          if (dCenter <= 3.5 && y >= 6 && y <= h - 8) {
            const groove = y % 8 === 0 ? 0.35 : 0.12;
            return bayerPick(x, y, groove) ? [68, 78, 108] : [42, 48, 72];
          }
          // Forged grain mid-bevel
          const grain = Math.sin(y * 0.35 + hash2(x >> 1, y >> 2, 41) * 1.4) * 0.22;
          const pick = bayerPick(x, y, 0.46 + grain + hash2(x, y, 17) * 0.18);
          return pick ? [164, 178, 206] : [122, 136, 166];
        });
      });

    case 'weapon_circuit':
      return buildCanvas(32, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const dCenter = Math.abs(x - 15.5);
          if (dCenter >= 11.5) return bayerPick(x, y, 0.82) ? [242, 254, 255] : [178, 240, 252];
          // Etched circuit bus trace down the fuller
          const trace = (dCenter >= 1.5 && dCenter <= 3.5 && y >= 6 && y <= h - 6) ||
            (y % 12 === 0 && dCenter <= 7.5 && hash2(x >> 1, y, 303) > 0.35);
          if (trace) return [84, 242, 255];
          const vent = y % 16 >= 13 && dCenter >= 6.5 && dCenter <= 9.5;
          if (vent) return [28, 34, 52];
          if (dCenter <= 5.5) return bayerPick(x, y, 0.32) ? [58, 66, 98] : [36, 40, 66];
          const pick = bayerPick(x, y, 0.45 + hash2(x, y, 91) * 0.2);
          return pick ? [136, 154, 192] : [96, 112, 148];
        });
      });

    case 'weapon_gold':
      return buildCanvas(32, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const dCenter = Math.abs(x - 15.5);
          // Ivory-gold razor edge
          if (dCenter >= 11.5) return bayerPick(x, y, 0.8) ? [255, 248, 214] : [248, 218, 126];
          // Roman chevron filigree along central spine
          const chev = ((Math.abs(y % 10 - 5) + Math.floor(dCenter)) === 4) && dCenter <= 5;
          if (chev) return [255, 232, 152];
          if (dCenter <= 4.0 && y >= 5 && y <= h - 6) {
            return bayerPick(x, y, 0.35) ? [138, 92, 34] : [92, 58, 22];
          }
          const gleam = Math.sin((x + y * 0.4) * 0.35) * 0.22;
          return bayerPick(x, y, 0.48 + gleam + hash2(x, y, 67) * 0.18)
            ? [236, 186, 84]
            : [176, 128, 48];
        });
      });

    case 'weapon_obsidian':
      return buildCanvas(32, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const dCenter = Math.abs(x - 15.5);
          if (dCenter >= 11.5) return bayerPick(x, y, 0.72) ? [244, 196, 255] : [188, 118, 236];
          const crack = Math.abs((x - 15.5) - Math.sin(y * 0.28) * 3.5) < 1.0 && y % 14 < 9;
          if (crack) return [246, 98, 222];
          if (dCenter <= 5.0) return bayerPick(x, y, 0.25) ? [42, 30, 64] : [22, 16, 38];
          const facet = bayerPick(x, y, 0.42 + hash2(x >> 1, y >> 2, 515) * 0.32);
          return facet ? [84, 64, 116] : [54, 40, 82];
        });
      });

    case 'weapon_grip':
      return buildCanvas(32, 32, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          if (y <= 2 || y >= h - 3) return [224, 178, 86];
          const wrapA = (x + y) % 8 === 0;
          const wrapB = (x - y + 32) % 8 === 0;
          if (wrapA || wrapB) return [36, 26, 28];
          const rivet = (y === 15 || y === 16) && (x === 7 || x === 23);
          if (rivet) return [236, 188, 94];
          return bayerPick(x, y, 0.44 + hash2(x, y, 229) * 0.22) ? [102, 72, 56] : [72, 48, 38];
        });
      });

    case 'shield_boss':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const edge = x < 4 || x >= w - 4 || y < 4 || y >= h - 4;
          if (edge) {
            const rivet = ((x === 2 || x === w - 3) && y % 10 === 2) || ((y === 2 || y === h - 3) && x % 10 === 2);
            if (rivet) return [252, 224, 138];
            return bayerPick(x, y, 0.55) ? [216, 164, 68] : [142, 102, 38];
          }
          const dx = Math.abs(x - 31.5), dy = Math.abs(y - 31.5);
          const crest = (Math.abs(dx - dy) < 2.2 && dx > 7 && dx < 24) || (dx < 2.2 && dy < 26) || (dy < 2.2 && dx < 22);
          if (crest) return [238, 194, 96];
          const pick = bayerPick(x, y, 0.42 + hash2(x, y, 733) * 0.25);
          return pick ? [76, 86, 122] : [48, 54, 84];
        });
      });

    case 'armor_plate':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          // Thin 1px perimeter border seam
          if (x === 0 || x === w - 1 || y === 0 || y === h - 1) return [44, 48, 66];
          // Crisp bright bevel on top 3px edge & grounded shadow along lower 3px edge
          if (y <= 3) return bayerPick(x, y, 0.78) ? [232, 236, 246] : [206, 212, 226];
          if (y >= h - 3) return [92, 98, 120];
          // Subtle corner brass rivets
          const rivet = (x === 4 || x === w - 5) && (y === 5 || y === h - 6);
          if (rivet) return [232, 198, 118];
          // Smooth vertical forged patina & fine brushed highlight (no harsh zebra banding)
          const vertGrad = 1 - y / h;
          const sheen = Math.sin((x / w) * Math.PI) * 0.16;
          const patina = hash2(x >> 1, y >> 1, 617) * 0.16 + hash2(x, y, 271) * 0.1;
          return bayerPick(x, y, 0.32 + vertGrad * 0.32 + sheen + patina)
            ? [184, 192, 212]
            : [142, 151, 176];
        });
      });

    case 'armor_leather':
      return buildCanvas(32, 32, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          if (y === 0 || y === h - 1 || x === 0 || x === w - 1) return [196, 148, 78];
          const diagA = (x + y) % 8 === 0;
          const diagB = (x - y + 32) % 8 === 0;
          if (diagA || diagB) return [69, 44, 32];
          const stud = (x % 8 === 4) && (y % 8 === 4);
          if (stud) return [223, 178, 100];
          return bayerPick(x, y, 0.44 + hash2(x, y, 419) * 0.24) ? [166, 116, 86] : [138, 93, 66];
        });
      });

    case 'armor_cape':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          // Gold shoulder piping & single crisp antique-gold Greek-key border ONLY along bottom hem
          if (y < 3) return [224, 182, 86];
          if (y >= h - 4) return [230, 188, 90];
          if (y >= h - 8) {
            const keyPattern = (x % 8 < 5 && y === h - 7) || (x % 8 === 0) || (x % 8 >= 3 && y === h - 5);
            return keyPattern ? [220, 176, 82] : [94, 17, 34];
          }
          if (x <= 1 || x >= w - 2) return [196, 152, 68];
          // Continuous draped vertical wool folds & fine cloth weave (no repeating center diamond)
          const fold = Math.sin((x / w) * Math.PI * 6) * 0.28 + Math.cos(x * 0.28) * 0.12 + 0.5;
          const weave = hash2(x, y >> 1, 271) * 0.14;
          return bayerPick(x, y, 0.26 + fold * 0.48 + weave)
            ? [143, 31, 52]
            : [94, 17, 34];
        });
      });

    case 'marble_silicon':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          const row = Math.floor(y / 16);
          const ox = (row % 2) * 16;
          const bx = (x + ox) % 32;
          const by = y % 16;
          if (by === 0 || bx === 0) return [40, 40, 56];
          if (by === 1 || bx === 1) return [212, 208, 204];
          // Delicate warm gold-quartz mineral vein running diagonally
          const vein = Math.abs((x - y * 0.7) % 28 - 14) < 0.75 && hash2(x >> 1, y >> 1, 907) > 0.35;
          if (vein) return [207, 176, 110];
          const blockTint = hash2(row, Math.floor((x + ox) / 32), 353) * 0.24;
          return bayerPick(x, y, 0.34 + blockTint + hash2(x, y, 109) * 0.24)
            ? [180, 176, 180]
            : [150, 148, 156];
        });
      });

    case 'building_tower':
      return buildCanvas(128, 128, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          // 4 columns x 4 floor bays (32x32 px each) on neutral bright masonry so material tints pop
          const col = Math.floor(x / 32);
          const fl = Math.floor(y / 32);
          const fx = x % 32;
          const fy = y % 32;
          // Floor spandrel ledge & shadow under cornice (fy=0 is top of floor in CanvasTexture)
          if (fy <= 2) return [236, 232, 224];
          if (fy >= 3 && fy <= 5) return [176, 170, 162];
          if (fy === 6) return [114, 108, 102];
          // Vertical stone pilaster joints between bays
          if (fx === 0 || fx === 31) return [168, 162, 154];
          // Framed architectural double-pane window bay (fx: 6..25, fy: 9..26)
          if (fx >= 6 && fx <= 25 && fy >= 9 && fy <= 26) {
            if (fy === 26 || fy === 25) return [230, 224, 214]; // sunlit windowsill at bottom
            if (fx === 6 || fx === 25 || fy === 9) return [54, 60, 72]; // muted slate window casing
            if (fx === 15 || fx === 16 || fy === 17) return [66, 72, 84]; // cross mullions
            const subPane = fx < 15 ? 0 : 1;
            const winSeed = hash2(col * 2 + subPane, fl, 443);
            if (winSeed > 0.56) {
              // Warm lit office/interior window
              const shade = bayerPick(x, y, 0.65 - (fy - 10) * 0.02);
              if (winSeed > 0.86) return shade ? [252, 234, 182] : [236, 198, 118];
              return shade ? [246, 212, 128] : [214, 162, 84];
            }
            if (winSeed > 0.44) {
              // Cool lit studio pane
              return bayerPick(x, y, 0.62) ? [154, 226, 246] : [110, 186, 214];
            }
            // Muted twilight reflective glass with subtle skylight streak
            const streak = Math.abs((fx - 7) - (fy - 10)) <= 1;
            if (streak) return [88, 116, 138];
            return bayerPick(x, y, 0.35 + (25 - fy) * 0.015) ? [64, 88, 112] : [50, 70, 92];
          }
          // Exterior concrete/stone wall panels with fine PS1 block courses
          const seam = fy % 8 === 0 || ((x + (Math.floor(fy / 8) % 2) * 16) % 32 === 0);
          if (seam) return [188, 182, 174];
          const grit = hash2(x, y, 617);
          return bayerPick(x, y, 0.45 + grit * 0.32) ? [222, 218, 210] : [202, 196, 188];
        });
      });

    case 'building_tenement':
      return buildCanvas(128, 128, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          // 3 apartment bays across (42/43px) x 4 stories down (32px each) on textured brick/masonry
          const col = Math.min(2, Math.floor(x / 42));
          const fl = Math.floor(y / 32);
          const fx = x - col * 42;
          const fy = y % 32;
          // Ledge between apartment stories
          if (fy === 0 || fy === 1) return [228, 222, 212];
          if (fy === 2) return [132, 124, 116];
          // Apartment window (fx: 9..32, fy: 7..25)
          if (fx >= 9 && fx <= 32 && fy >= 7 && fy <= 25) {
            if (fy <= 8) return [224, 216, 204]; // stone lintel
            if (fy >= 24) return [232, 224, 212]; // projecting sill
            if (fx === 9 || fx === 10 || fx === 31 || fx === 32) return [56, 54, 62]; // side jambs
            if (fx === 20 || fx === 21 || fy === 15) return [68, 62, 62]; // sash bar
            const lit = hash2(col, fl, 733);
            if (lit > 0.48) {
              const warm = bayerPick(x, y, 0.72 - (fy - 9) * 0.025);
              if (lit > 0.82) return warm ? [252, 232, 174] : [230, 188, 108];
              return warm ? [246, 202, 114] : [198, 144, 72];
            }
            const glassGlint = Math.abs((fx - 11) - (fy - 9)) <= 1;
            if (glassGlint) return [86, 110, 132];
            return bayerPick(x, y, 0.4) ? [60, 78, 98] : [48, 62, 82];
          }
          // Weathered running-bond brick courses
          const bRow = Math.floor(y / 6);
          const bOff = (bRow % 2) * 8;
          const bx = (x + bOff) % 16;
          const by = y % 6;
          if (by === 0 || bx === 0) return [170, 162, 154];
          const bTone = hash2(bRow, Math.floor((x + bOff) / 16), 211);
          return bayerPick(x, y, 0.35 + bTone * 0.45 + hash2(x, y, 89) * 0.15)
            ? [216, 208, 200]
            : [194, 186, 176];
        });
      });

    case 'building_spire':
      return buildCanvas(128, 128, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          // Vertical curtain-wall pilasters & slim lancet/ribbon windows
          const bay = Math.floor(x / 16);
          const fl = Math.floor(y / 24);
          const fx = x % 16;
          const fy = y % 24;
          if (fy <= 2) return [232, 228, 220];
          if (fy === 3) return [124, 120, 116];
          if (fx <= 2 || fx >= 13) {
            return bayerPick(x, y, 0.5 + hash2(x, y, 331) * 0.25) ? [222, 218, 212] : [196, 192, 186];
          }
          if (fy >= 5 && fy <= 21) {
            if (fy === 5 || fy === 21 || fx === 3 || fx === 12) return [54, 60, 72];
            const wHash = hash2(bay, fl, 557);
            if (wHash > 0.55) {
              return wHash > 0.84
                ? [144, 226, 248]
                : bayerPick(x, y, 0.68) ? [248, 218, 136] : [214, 168, 88];
            }
            return bayerPick(x, y, 0.42) ? [64, 88, 112] : [50, 68, 88];
          }
          return [184, 180, 174];
        });
      });

    case 'building_podium':
      return buildCanvas(64, 64, (ctx, w, h) => {
        fillDither(ctx, w, h, (x, y) => {
          // Heavy ground-level ashlar stone podium with transom display windows
          const row = Math.floor(y / 16);
          const ox = (row % 2) * 16;
          const bx = (x + ox) % 32;
          const by = y % 16;
          if (y >= 54) return [110, 104, 98]; // base plinth kickplate
          if (row === 1 && (x % 32 >= 6 && x % 32 <= 25) && by >= 3 && by <= 13) {
            if (by === 3 || x % 32 === 6 || x % 32 === 25) return [42, 38, 36];
            return hash2(Math.floor(x / 32), row, 907) > 0.35 ? [242, 204, 122] : [48, 66, 86];
          }
          if (bx === 0 || by === 0) return [96, 90, 84];
          if (bx === 1 || by === 1) return [218, 212, 204];
          const shade = hash2(row, Math.floor((x + ox) / 32), 401);
          return bayerPick(x, y, 0.4 + shade * 0.35 + hash2(x, y, 59) * 0.2)
            ? [198, 192, 184]
            : [172, 166, 158];
        });
      });
  }
}

export function getProceduralTextureStats(): { count: number; estimatedBytes: number } {
  let count = 0;
  let estimatedBytes = 0;
  for (const tex of cache.values()) {
    if (!tex) continue;
    count++;
    const img = tex.image as { width?: number; height?: number } | undefined;
    const w = img?.width ?? 32;
    const h = img?.height ?? 32;
    estimatedBytes += w * h * 4;
  }
  return { count, estimatedBytes };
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
  flatShading?: boolean;
  vertexColors?: boolean;
}): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: opts.color,
    map: opts.map ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    flatShading: opts.flatShading ?? true,
    vertexColors: opts.vertexColors ?? false,
    dithering: true,
  });
  if (opts.curved !== false) patchCurvedMaterial(mat, Boolean(opts.ps1Snap));
  return mat;
}
