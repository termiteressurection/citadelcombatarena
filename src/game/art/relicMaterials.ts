import * as THREE from 'three';
import { CURVE_UNIFORMS } from './curvature';

export type MatcapKind = 'steel' | 'gold' | 'obsidian' | 'crimson';

const matcapCache = new Map<MatcapKind, THREE.CanvasTexture | null>();

export const RELIC_UNIFORMS = {
  uRelicTime: { value: 0 },
};

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function mixRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function createMatcapTexture(kind: MatcapKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const palettes: Record<MatcapKind, {
    shadow: [number, number, number];
    mid: [number, number, number];
    band: [number, number, number];
    spec: [number, number, number];
    rim: [number, number, number];
  }> = {
    steel: {
      shadow: [48, 56, 84],
      mid: [104, 124, 168],
      band: [188, 228, 255],
      spec: [255, 255, 255],
      rim: [96, 214, 245],
    },
    gold: {
      shadow: [88, 58, 30],
      mid: [184, 128, 44],
      band: [255, 216, 104],
      spec: [255, 250, 224],
      rim: [238, 154, 62],
    },
    obsidian: {
      shadow: [44, 38, 68],
      mid: [74, 62, 110],
      band: [192, 108, 238],
      spec: [248, 216, 255],
      rim: [142, 92, 216],
    },
    crimson: {
      shadow: [72, 32, 46],
      mid: [162, 46, 70],
      band: [255, 110, 130],
      spec: [255, 232, 220],
      rim: [224, 82, 174],
    },
  };

  const p = palettes[kind];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Sphere normal coords in -1..1 (canvas Y+ is down, so ny inverted)
      const nx = (x + 0.5) / (size * 0.5) - 1;
      const ny = 1 - (y + 0.5) / (size * 0.5);
      const r2 = nx * nx + ny * ny;
      const nz = Math.sqrt(Math.max(0.01, 1 - Math.min(1, r2)));
      const rim = Math.pow(Math.max(0, 1 - nz), 1.8);

      // Sharp arcade/PS1 anisostropic metallic horizon band + tight key specular
      const diag = nx * 0.42 + ny * 0.91;
      const bandMask = Math.exp(-Math.pow((diag - 0.12) * 3.8, 2));
      const keyDot = Math.max(0, nx * -0.45 + ny * 0.72 + nz * 0.53);
      const specMask = Math.pow(keyDot, 14);
      const upperLight = Math.max(0, Math.min(1, ny * 0.5 + 0.5));

      let rgb = mixRgb(p.shadow, p.mid, upperLight * 0.85);
      rgb = mixRgb(rgb, p.band, bandMask * 0.88);
      rgb = mixRgb(rgb, p.rim, rim * 0.52);
      rgb = mixRgb(rgb, p.spec, specMask);

      const idx = (y * size + x) * 4;
      d[idx] = clamp255(rgb[0]);
      d[idx + 1] = clamp255(rgb[1]);
      d[idx + 2] = clamp255(rgb[2]);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getMatcapTexture(kind: MatcapKind): THREE.CanvasTexture | null {
  if (!matcapCache.has(kind)) matcapCache.set(kind, createMatcapTexture(kind));
  return matcapCache.get(kind) ?? null;
}

export function getMatcapTextureStats(): { count: number; estimatedBytes: number } {
  let count = 0;
  let estimatedBytes = 0;
  for (const tex of matcapCache.values()) {
    if (!tex) continue;
    count++;
    const img = tex.image as { width?: number; height?: number } | undefined;
    estimatedBytes += (img?.width ?? 32) * (img?.height ?? 32) * 4;
  }
  return { count, estimatedBytes };
}

export interface RelicMaterialUniforms {
  uEdgeHeat: { value: number };
  uHeatColor: { value: THREE.Color };
  uMatcapStrength: { value: number };
  uFlowStrength: { value: number };
}

export function makeRelicMaterial(opts: {
  color: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  matcap?: MatcapKind | null;
  matcapStrength?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  heatColor?: THREE.ColorRepresentation;
  flowStrength?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  wireframe?: boolean;
  curved?: boolean;
  ps1Snap?: boolean;
  flatShading?: boolean;
  vertexColors?: boolean;
}): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: opts.color,
    map: opts.map ?? null,
    ...(opts.emissive !== undefined ? { emissive: opts.emissive } : {}),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    wireframe: opts.wireframe ?? false,
    flatShading: opts.flatShading ?? true,
    vertexColors: opts.vertexColors ?? false,
    dithering: true,
  });

  const matcapTex = opts.matcap ? getMatcapTexture(opts.matcap) : null;
  const relicUniforms: RelicMaterialUniforms = {
    uEdgeHeat: { value: 0 },
    uHeatColor: { value: new THREE.Color(opts.heatColor ?? '#ffae33') },
    uMatcapStrength: { value: matcapTex ? (opts.matcapStrength ?? 0.68) : 0 },
    uFlowStrength: { value: opts.flowStrength ?? 0 },
  };
  mat.userData.relicUniforms = relicUniforms;

  const ps1Snap = Boolean(opts.ps1Snap);
  const curved = opts.curved !== false;
  const hasMatcap = Boolean(matcapTex);

  mat.customProgramCacheKey = () =>
    `boneyard-relic-v1-${ps1Snap ? 1 : 0}-${curved ? 1 : 0}-${hasMatcap ? 1 : 0}-${opts.flatShading !== false ? 1 : 0}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCurveOrigin = CURVE_UNIFORMS.uCurveOrigin;
    shader.uniforms.uCurveRadius = CURVE_UNIFORMS.uCurveRadius;
    shader.uniforms.uPs1Snap = CURVE_UNIFORMS.uPs1Snap;
    shader.uniforms.uRelicTime = RELIC_UNIFORMS.uRelicTime;
    shader.uniforms.uEdgeHeat = relicUniforms.uEdgeHeat;
    shader.uniforms.uHeatColor = relicUniforms.uHeatColor;
    shader.uniforms.uMatcapStrength = relicUniforms.uMatcapStrength;
    shader.uniforms.uFlowStrength = relicUniforms.uFlowStrength;
    if (matcapTex) shader.uniforms.uMatcap = { value: matcapTex };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uCurveOrigin;
uniform float uCurveRadius;
uniform float uPs1Snap;
varying vec2 vRelicUv;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
#ifdef USE_UV
  vRelicUv = uv;
#else
  vRelicUv = vec2(0.5);
#endif`,
      )
      .replace(
        '#include <project_vertex>',
        `vec4 curveWorld = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  curveWorld = instanceMatrix * curveWorld;
#endif
curveWorld = modelMatrix * curveWorld;
${curved ? `if (uCurveRadius > 0.0 && uCurveRadius < 50000.0) {
  vec2 curveD = curveWorld.xz - uCurveOrigin.xz;
  curveWorld.y -= dot(curveD, curveD) / (2.0 * uCurveRadius);
}` : ''}
vec4 mvPosition = viewMatrix * curveWorld;
gl_Position = projectionMatrix * mvPosition;${
          ps1Snap
            ? `\nvec2 snapRes = vec2(uPs1Snap, uPs1Snap * 0.75);
if (gl_Position.w > 0.001) { gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapRes + 0.5) / snapRes * gl_Position.w; }`
            : ''
        }`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vRelicUv;
uniform float uRelicTime;
uniform float uEdgeHeat;
uniform vec3 uHeatColor;
uniform float uMatcapStrength;
uniform float uFlowStrength;
${hasMatcap ? 'uniform sampler2D uMatcap;' : ''}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
${hasMatcap ? `vec2 mcUv = clamp(normal.xy * 0.46 + 0.5, 0.02, 0.98);
vec3 mc = texture2D(uMatcap, mcUv).rgb;
vec3 mcSpec = pow(mc, vec3(1.75));
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.55 + mc * 1.15), clamp(uMatcapStrength * 0.72, 0.0, 1.0));
totalEmissiveRadiance += mcSpec * (0.42 * uMatcapStrength) * (0.28 + 0.72 * diffuseColor.rgb);` : ''}
if (uEdgeHeat > 0.005) {
  float edgeMask = mix(0.25, 1.35, pow(abs(vRelicUv.x - 0.5) * 2.0, 1.35));
  totalEmissiveRadiance += uHeatColor * (uEdgeHeat * edgeMask * 0.95);
}
if (uFlowStrength > 0.005) {
  float pulseWave = 0.5 + 0.5 * sin(vRelicUv.y * 14.0 - uRelicTime * 5.2);
  totalEmissiveRadiance += uHeatColor * (pow(pulseWave, 3.0) * uFlowStrength);
}`,
      );
  };

  return mat;
}

/**
 * Welds normals by rounded spatial position into `aOutlineNormal` so BackSide inverted-hull
 * outlines extrude cleanly without cracking open on sharp flat-shaded bevel edges.
 */
export function buildSmoothNormalOutlineGeo(sourceGeo: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = sourceGeo.clone();
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const buckets = new Map<string, [number, number, number]>();

  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)}:${Math.round(pos.getY(i) * 2000)}:${Math.round(pos.getZ(i) * 2000)}`;
    const acc = buckets.get(key);
    const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);
    if (acc) {
      acc[0] += nx; acc[1] += ny; acc[2] += nz;
    } else {
      buckets.set(key, [nx, ny, nz]);
    }
  }

  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)}:${Math.round(pos.getY(i) * 2000)}:${Math.round(pos.getZ(i) * 2000)}`;
    const acc = buckets.get(key)!;
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    out[i * 3] = acc[0] / len;
    out[i * 3 + 1] = acc[1] / len;
    out[i * 3 + 2] = acc[2] / len;
  }

  geo.setAttribute('aOutlineNormal', new THREE.BufferAttribute(out, 3));
  return geo;
}

export function makeInkOutlineMaterial(opts?: {
  color?: THREE.ColorRepresentation;
  width?: number;
  curved?: boolean;
  ps1Snap?: boolean;
}): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: opts?.color ?? '#36334c',
    side: THREE.BackSide,
  });
  const widthUniform = { value: opts?.width ?? 0.009 };
  mat.userData.outlineWidth = widthUniform;

  const ps1Snap = Boolean(opts?.ps1Snap);
  const curved = opts?.curved !== false;
  mat.customProgramCacheKey = () => `boneyard-ink-outline-v1-${ps1Snap ? 1 : 0}-${curved ? 1 : 0}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCurveOrigin = CURVE_UNIFORMS.uCurveOrigin;
    shader.uniforms.uCurveRadius = CURVE_UNIFORMS.uCurveRadius;
    shader.uniforms.uPs1Snap = CURVE_UNIFORMS.uPs1Snap;
    shader.uniforms.uOutlineWidth = widthUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 aOutlineNormal;
uniform float uOutlineWidth;
uniform vec3 uCurveOrigin;
uniform float uCurveRadius;
uniform float uPs1Snap;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float nLen = length(aOutlineNormal);
if (nLen > 0.0001) {
  transformed += (aOutlineNormal / nLen) * uOutlineWidth;
}`,
      )
      .replace(
        '#include <project_vertex>',
        `vec4 curveWorld = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  curveWorld = instanceMatrix * curveWorld;
#endif
curveWorld = modelMatrix * curveWorld;
${curved ? `if (uCurveRadius > 0.0 && uCurveRadius < 50000.0) {
  vec2 curveD = curveWorld.xz - uCurveOrigin.xz;
  curveWorld.y -= dot(curveD, curveD) / (2.0 * uCurveRadius);
}` : ''}
vec4 mvPosition = viewMatrix * curveWorld;
gl_Position = projectionMatrix * mvPosition;${
          ps1Snap
            ? `\nvec2 snapRes = vec2(uPs1Snap, uPs1Snap * 0.75);
if (gl_Position.w > 0.001) { gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapRes + 0.5) / snapRes * gl_Position.w; }`
            : ''
        }`,
      );
  };
  return mat;
}
