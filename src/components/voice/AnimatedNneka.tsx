import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, StyleSheet, View } from 'react-native';
import { Asset } from 'expo-asset';
import { type ExpoWebGLRenderingContext, GLView } from 'expo-gl';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import * as THREE from 'three';

import { mouthOpenness } from '@/features/voice/lipSync';
import { levelToUnit } from '@/features/voice/vad';

export type NnekaExpression =
  'happy' | 'listening' | 'thinking' | 'speaking' | 'laughing' | 'sad' | 'waving' | 'caring' | 'winking';

const PORTRAIT = require('../../../assets/images/nneka-avatar-real.jpg');
// Identical to PORTRAIT except both eyes are closed (taken from real footage of her).
const PORTRAIT_BLINK = require('../../../assets/images/nneka-avatar-real-blink.jpg');
// 4x4 grid of real mouth shapes aligned to PORTRAIT. Each cell covers the 256px square at
// (364, 440) of the 1024px portrait, ordered from closed to wide open.
const MOUTH_ATLAS = require('../../../assets/images/nneka-mouth-atlas.jpg');
// Measured openness of each atlas cell, normalised to 0..1.
const MOUTH_OPENNESS = [
  0.0086, 0.009, 0.0093, 0.0636, 0.0828, 0.0865, 0.1031, 0.1203, 0.135, 0.1492, 0.1618, 0.1879, 0.1906, 0.224,
  0.2313,
].map((v) => v / 0.2313);
// Below this the portrait's own closed smile is shown instead of an atlas cell.
const MOUTH_CLOSED = 0.08;
const MOUTH_CROSSFADE_S = 0.05;

const FRAME_MS = 33;
// The shader zooms in slightly so head and chest motion never reveals the photo's edges.
const OVERSCAN = 1.04;

type Pose = { roll: number; pitch: number; yaw: number; zoom: number; light: number };

const POSES: Record<NnekaExpression, Pose> = {
  happy: { roll: 0, pitch: 0, yaw: 0, zoom: OVERSCAN, light: 1 },
  listening: { roll: -0.045, pitch: 0.004, yaw: -0.008, zoom: OVERSCAN + 0.02, light: 1.01 },
  thinking: { roll: 0.05, pitch: -0.012, yaw: 0.012, zoom: OVERSCAN, light: 0.99 },
  speaking: { roll: 0, pitch: 0, yaw: 0, zoom: OVERSCAN, light: 1 },
  laughing: { roll: -0.03, pitch: -0.004, yaw: 0, zoom: OVERSCAN + 0.01, light: 1.04 },
  sad: { roll: 0.035, pitch: 0.014, yaw: -0.004, zoom: OVERSCAN - 0.01, light: 0.95 },
  waving: { roll: -0.04, pitch: -0.004, yaw: 0.006, zoom: OVERSCAN + 0.01, light: 1.04 },
  caring: { roll: 0.06, pitch: 0.006, yaw: 0, zoom: OVERSCAN + 0.02, light: 1.04 },
  winking: { roll: -0.03, pitch: 0, yaw: 0.004, zoom: OVERSCAN, light: 1.02 },
};

const AURA_COLORS: Record<NnekaExpression, number> = {
  happy: 0xd99aa8,
  listening: 0xd8443c,
  thinking: 0xb58bd1,
  speaking: 0x8e1a45,
  laughing: 0xf0b84c,
  sad: 0x7b89a8,
  waving: 0xe6b85c,
  caring: 0xf3b6c8,
  winking: 0xe6b85c,
};

const PORTRAIT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// All motion is an inverse warp of the photo, so skin, hair and fabric stay photographic.
// Coordinates are top-down image space (0,0 = top-left of the portrait).
const PORTRAIT_FRAGMENT = /* glsl */ `
  uniform sampler2D uTex;
  uniform sampler2D uBlinkTex;
  uniform float uTime;
  uniform float uBlinkL;
  uniform float uBlinkR;
  uniform float uBreath;
  uniform float uYaw;
  uniform float uPitch;
  uniform float uRoll;
  uniform float uZoom;
  uniform float uLight;
  uniform sampler2D uMouthTex;
  uniform float uCellA;
  uniform float uCellB;
  uniform float uCellMix;
  varying vec2 vUv;

  const vec2 HEAD_CENTER = vec2(0.49, 0.40);
  const vec2 HEAD_RADIUS = vec2(0.27, 0.34);
  const vec2 NECK_PIVOT = vec2(0.49, 0.70);
  const vec2 MOUTH_PATCH = vec2(364.0, 440.0) / 1024.0;
  const float MOUTH_PATCH_SIZE = 256.0 / 1024.0;
  const vec2 MOUTH_CENTER = vec2(492.0, 562.0) / 1024.0;
  const vec2 MOUTH_RADIUS = vec2(104.0, 92.0) / 1024.0;

  vec2 rotateAround(vec2 p, vec2 c, float a) {
    p -= c;
    float s = sin(a);
    float co = cos(a);
    return c + vec2(co * p.x - s * p.y, s * p.x + co * p.y);
  }

  vec3 withMouth(vec3 col, float cell, vec2 p, float mask) {
    if (cell < 0.0) return col;
    vec2 local = clamp((p - MOUTH_PATCH) / MOUTH_PATCH_SIZE, 0.0, 1.0);
    vec2 origin = vec2(mod(cell, 4.0), floor(cell / 4.0)) * 0.25;
    return mix(col, texture2D(uMouthTex, origin + local * 0.25).rgb, mask);
  }

  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y);
    p = 0.5 + (p - 0.5) / uZoom;

    float chest = smoothstep(0.58, 0.98, p.y);
    p.y += uBreath * 0.007 * chest;
    p.x = 0.5 + (p.x - 0.5) / (1.0 + uBreath * 0.004 * chest);

    float headMask = 1.0 - smoothstep(0.78, 1.18, length((p - HEAD_CENTER) / HEAD_RADIUS));
    vec2 h = rotateAround(p, NECK_PIVOT, -uRoll);
    vec2 q = (h - HEAD_CENTER) / HEAD_RADIUS;
    float bulge = max(0.0, 1.0 - dot(q, q));
    h.x -= uYaw * bulge;
    h.y -= uPitch * bulge;
    h.y += uBreath * 0.003;
    p = mix(p, h, headMask);

    vec3 open = texture2D(uTex, p).rgb;
    vec3 closed = texture2D(uBlinkTex, p).rgb;
    float blink = mix(uBlinkL, uBlinkR, smoothstep(0.46, 0.52, p.x));
    vec3 col = mix(open, closed, blink);

    float mouthMask = 1.0 - smoothstep(0.65, 1.2, length((p - MOUTH_CENTER) / MOUTH_RADIUS));
    col = mix(withMouth(col, uCellA, p, mouthMask), withMouth(col, uCellB, p, mouthMask), uCellMix);

    vec2 keyLight = vec2(0.36 + 0.03 * sin(uTime * 0.3), 0.30 + 0.02 * cos(uTime * 0.23));
    float glow = exp(-dot(p - keyLight, p - keyLight) * 6.0);
    col *= uLight + 0.05 * glow;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => mounted && setReduce(v))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/** Proxies the expo-gl context so three.js can treat it as a browser WebGL context. */
function wrapContext(gl: ExpoWebGLRenderingContext): WebGLRenderingContext {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        const val = (gl as unknown as Record<PropertyKey, unknown>)[prop];
        return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(gl) : val;
      },
      set(_target, prop, value) {
        (gl as unknown as Record<PropertyKey, unknown>)[prop] = value;
        return true;
      },
    },
  ) as unknown as WebGLRenderingContext;
}

function createRenderer(gl: ExpoWebGLRenderingContext) {
  const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
  const renderer = new THREE.WebGLRenderer({
    canvas: {
      width: w,
      height: h,
      style: {},
      addEventListener: () => {},
      removeEventListener: () => {},
      clientHeight: h,
    } as unknown as HTMLCanvasElement,
    context: wrapContext(gl),
    alpha: true,
    antialias: false,
  });
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

/** expo-gl uploads straight from a local file URI, which three's loaders cannot do. */
function uploadImageTexture(gl: ExpoWebGLRenderingContext, localUri: string): WebGLTexture {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, { localUri } as never);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

function useFrameLoop(frameRef: React.RefObject<(() => void) | null>) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = () => {
      frameRef.current?.();
      timer = setTimeout(tick, FRAME_MS);
    };
    timer = setTimeout(tick, FRAME_MS);
    return () => {
      if (timer) clearTimeout(timer);
      frameRef.current = null;
    };
  }, [frameRef]);
}

/**
 * The photographic portrait rendered through three.js: breathing, a subtle 3D head turn
 * and tilt per expression, natural blinking and soft moving light.
 */
function PortraitLayer({
  expression,
  level,
  reduceMotion,
  onReady,
  onFail,
}: {
  expression: NnekaExpression;
  level?: number;
  reduceMotion: boolean;
  onReady: () => void;
  onFail: () => void;
}) {
  const exprRef = useRef(expression);
  exprRef.current = expression;
  const levelRef = useRef(level);
  levelRef.current = level;
  const reduceRef = useRef(reduceMotion);
  reduceRef.current = reduceMotion;
  const frameRef = useRef<(() => void) | null>(null);
  useFrameLoop(frameRef);

  const onContextCreate = async (gl: ExpoWebGLRenderingContext) => {
    try {
      const [open, closed, mouths] = await Asset.loadAsync([PORTRAIT, PORTRAIT_BLINK, MOUTH_ATLAS]);
      if (!open.localUri || !closed.localUri || !mouths.localUri) throw new Error('Portrait assets unavailable');

      const openTex = uploadImageTexture(gl, open.localUri);
      const closedTex = uploadImageTexture(gl, closed.localUri);
      const mouthTex = uploadImageTexture(gl, mouths.localUri);
      const renderer = createRenderer(gl);

      const uniforms = {
        uTex: { value: new THREE.ExternalTexture(openTex) },
        uBlinkTex: { value: new THREE.ExternalTexture(closedTex) },
        uTime: { value: 0 },
        uBlinkL: { value: 0 },
        uBlinkR: { value: 0 },
        uBreath: { value: 0 },
        uYaw: { value: 0 },
        uPitch: { value: 0 },
        uRoll: { value: 0 },
        uZoom: { value: OVERSCAN },
        uLight: { value: 1 },
        uMouthTex: { value: new THREE.ExternalTexture(mouthTex) },
        uCellA: { value: -1 },
        uCellB: { value: -1 },
        uCellMix: { value: 1 },
      };
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      scene.add(
        new THREE.Mesh(
          new THREE.PlaneGeometry(2, 2),
          new THREE.ShaderMaterial({
            uniforms,
            vertexShader: PORTRAIT_VERTEX,
            fragmentShader: PORTRAIT_FRAGMENT,
            depthTest: false,
            depthWrite: false,
          }),
        ),
      );

      const pose = { ...POSES.happy };
      let t = 0;
      let nextBlinkAt = 1.4;
      let blinkStart = -1;
      let winkStart = -1;
      let lastExpr = exprRef.current;
      let readySent = false;
      let mouth = 0;
      let cellA = -1;
      let cellB = -1;
      let cellMix = 1;

      const cellFor = (openness: number) => {
        if (openness < MOUTH_CLOSED) return -1;
        let best = 0;
        for (let i = 1; i < MOUTH_OPENNESS.length; i++) {
          if (Math.abs(MOUTH_OPENNESS[i] - openness) < Math.abs(MOUTH_OPENNESS[best] - openness)) best = i;
        }
        return best;
      };

      // A real blink: fast close, brief hold, slower reopen (~230 ms).
      const blinkCurve = (dt: number) => {
        if (dt < 0) return 0;
        if (dt < 0.07) return dt / 0.07;
        if (dt < 0.11) return 1;
        if (dt < 0.23) return 1 - (dt - 0.11) / 0.12;
        return 0;
      };

      frameRef.current = () => {
        const still = reduceRef.current;
        const expr = exprRef.current;
        if (!still) t += FRAME_MS / 1000;

        if (expr !== lastExpr) {
          if (expr === 'winking') winkStart = t;
          lastExpr = expr;
        }

        const target = POSES[expr];
        const ease = 0.08;
        pose.roll += (target.roll - pose.roll) * ease;
        pose.pitch += (target.pitch - pose.pitch) * ease;
        pose.yaw += (target.yaw - pose.yaw) * ease;
        pose.zoom += (target.zoom - pose.zoom) * ease;
        pose.light += (target.light - pose.light) * ease;

        let yaw = pose.yaw;
        let pitch = pose.pitch;
        let roll = pose.roll;
        let breath = 0;
        let blinkL = 0;
        let blinkR = 0;

        if (!still) {
          yaw += 0.006 * Math.sin(t * 0.37) + 0.003 * Math.sin(t * 0.91 + 0.7);
          pitch += 0.004 * Math.sin(t * 0.53 + 1);
          roll += 0.012 * Math.sin(t * 0.29);
          breath = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / (expr === 'sad' ? 5.2 : 3.8));

          if (expr === 'listening') pitch += levelToUnit(levelRef.current) * 0.006;
          if (expr === 'laughing') pitch += 0.007 * Math.abs(Math.sin(t * 9));
          if (expr === 'waving') pitch += 0.005 * Math.sin(t * 7);

          if (blinkStart < 0 && t >= nextBlinkAt && expr !== 'laughing') {
            blinkStart = t;
            const gap = expr === 'thinking' ? 4.5 : expr === 'listening' ? 3.6 : 2.6;
            nextBlinkAt = t + gap + Math.random() * 2.8;
          }
          if (blinkStart >= 0) {
            const b = blinkCurve(t - blinkStart);
            blinkL = blinkR = b;
            if (t - blinkStart > 0.23) blinkStart = -1;
          }
          if (winkStart >= 0) {
            const dt = t - winkStart;
            const wink = dt < 0.12 ? dt / 0.12 : dt < 0.55 ? 1 : dt < 0.72 ? 1 - (dt - 0.55) / 0.17 : 0;
            blinkL = Math.max(blinkL, wink);
            if (dt > 0.72) winkStart = -1;
          }
        }

        // Lips follow the voice: open quickly on each syllable, close a little slower.
        const targetMouth = mouthOpenness();
        mouth += (targetMouth - mouth) * (targetMouth > mouth ? 0.7 : 0.4);
        if (!still) pitch += mouth * 0.004;
        const cell = cellFor(mouth);
        if (cell !== cellB) {
          cellA = cellMix >= 0.5 ? cellB : cellA;
          cellB = cell;
          cellMix = 0;
        }
        cellMix = Math.min(1, cellMix + FRAME_MS / 1000 / MOUTH_CROSSFADE_S);
        uniforms.uCellA.value = cellA;
        uniforms.uCellB.value = cellB;
        uniforms.uCellMix.value = cellMix;

        uniforms.uTime.value = t;
        uniforms.uYaw.value = yaw;
        uniforms.uPitch.value = pitch;
        uniforms.uRoll.value = roll;
        uniforms.uBreath.value = breath;
        uniforms.uBlinkL.value = blinkL;
        uniforms.uBlinkR.value = blinkR;
        uniforms.uZoom.value = pose.zoom;
        uniforms.uLight.value = pose.light;

        renderer.render(scene, camera);
        gl.endFrameEXP();
        gl.getError();

        if (!readySent) {
          readySent = true;
          onReady();
        }
      };
    } catch (err) {
      console.warn('AnimatedNneka portrait disabled:', err instanceof Error ? err.message : err);
      onFail();
    }
  };

  return <GLView style={StyleSheet.absoluteFill} onContextCreate={(gl) => void onContextCreate(gl)} />;
}

/** Three.js aura behind the portrait: pulsing rings and drifting particles that follow her state. */
function AuraLayer({
  expression,
  level,
  reduceMotion,
}: {
  expression: NnekaExpression;
  level?: number;
  reduceMotion: boolean;
}) {
  const exprRef = useRef(expression);
  exprRef.current = expression;
  const levelRef = useRef(level);
  levelRef.current = level;
  const reduceRef = useRef(reduceMotion);
  reduceRef.current = reduceMotion;
  const frameRef = useRef<(() => void) | null>(null);
  const [failed, setFailed] = useState(false);
  useFrameLoop(frameRef);

  const onContextCreate = (gl: ExpoWebGLRenderingContext) => {
    try {
      const { drawingBufferWidth: w } = gl;
      const renderer = createRenderer(gl);

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
      camera.position.z = 2;

      const makeRing = (inner: number, outer: number, opacity: number) => {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xd99aa8,
          transparent: true,
          opacity,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 64), mat);
        scene.add(mesh);
        return { mesh, mat };
      };
      const ringA = makeRing(0.78, 0.84, 0.45);
      const ringB = makeRing(0.86, 0.9, 0.25);
      const ringC = makeRing(0.92, 0.94, 0.15);

      const COUNT = 36;
      const positions = new Float32Array(COUNT * 3);
      const speeds = new Float32Array(COUNT);
      const angles = new Float32Array(COUNT);
      const radii = new Float32Array(COUNT);
      const reset = (i: number, fresh: boolean) => {
        angles[i] = Math.random() * Math.PI * 2;
        radii[i] = fresh ? 0.8 + Math.random() * 0.18 : 0.8;
        speeds[i] = 0.002 + Math.random() * 0.004;
      };
      for (let i = 0; i < COUNT; i++) reset(i, true);
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const DOT = 32;
      const dotPixels = new Uint8Array(DOT * DOT * 4);
      for (let y = 0; y < DOT; y++) {
        for (let x = 0; x < DOT; x++) {
          const d = Math.hypot(x - DOT / 2 + 0.5, y - DOT / 2 + 0.5) / (DOT / 2);
          const i = (y * DOT + x) * 4;
          dotPixels[i] = dotPixels[i + 1] = dotPixels[i + 2] = 255;
          dotPixels[i + 3] = Math.round(255 * Math.max(0, Math.min(1, (1 - d) * 2.2)));
        }
      }
      const dotTexture = new THREE.DataTexture(dotPixels, DOT, DOT, THREE.RGBAFormat);
      dotTexture.needsUpdate = true;

      const pointsMat = new THREE.PointsMaterial({
        map: dotTexture,
        alphaTest: 0.02,
        color: 0xf3b6c8,
        size: Math.max(6, Math.round(w / 45)),
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      scene.add(new THREE.Points(geom, pointsMat));

      const target = new THREE.Color();
      let t = 0;
      let pulse = 0;

      frameRef.current = () => {
        const still = reduceRef.current;
        if (!still) t += FRAME_MS / 1000;
        const expr = exprRef.current;
        const active = expr === 'listening' || expr === 'speaking' || expr === 'laughing';
        const energy =
          expr === 'listening'
            ? levelToUnit(levelRef.current)
            : expr === 'speaking' || expr === 'laughing'
              ? 0.5 + 0.5 * Math.abs(Math.sin(t * 9))
              : 0;
        pulse += ((active ? energy : 0) - pulse) * 0.25;

        target.setHex(AURA_COLORS[expr]);
        for (const r of [ringA, ringB, ringC]) r.mat.color.lerp(target, 0.08);
        pointsMat.color.lerp(target, 0.05);

        const breathe = still ? 0 : Math.sin(t * (expr === 'sad' ? 1.2 : 2)) * 0.015;
        ringA.mesh.scale.setScalar(1 + breathe + pulse * 0.06);
        ringB.mesh.scale.setScalar(1 + breathe * 1.4 + pulse * 0.1 + (still ? 0 : Math.sin(t * 3.1) * 0.01));
        ringC.mesh.scale.setScalar(1 + breathe * 1.8 + pulse * 0.14);
        ringA.mat.opacity = 0.35 + pulse * 0.4;
        ringB.mat.opacity = 0.2 + pulse * 0.35;
        ringC.mat.opacity = 0.1 + pulse * 0.3;

        const speedBoost =
          expr === 'sad' ? 0.45 : 1 + pulse * 2.5 + (expr === 'waving' || expr === 'laughing' ? 1.8 : 0);
        for (let i = 0; i < COUNT; i++) {
          if (!still) {
            radii[i] += speeds[i] * speedBoost;
            angles[i] += 0.003 * speedBoost;
          }
          if (radii[i] > 1.05) reset(i, false);
          positions[i * 3] = Math.cos(angles[i]) * radii[i];
          positions[i * 3 + 1] = Math.sin(angles[i]) * radii[i];
          positions[i * 3 + 2] = 0;
        }
        geom.attributes.position.needsUpdate = true;

        renderer.render(scene, camera);
        gl.endFrameEXP();
        gl.getError();
      };
    } catch (err) {
      console.warn('AnimatedNneka aura disabled:', err instanceof Error ? err.message : err);
      setFailed(true);
    }
  };

  if (failed) return null;
  return <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />;
}

/** Hero framing: the photo is drawn this much larger than the circle and nudged up so her head fills it. */
const HERO_ZOOM = 1.1;
const HERO_SHIFT_X = (HERO_ZOOM - 1) * 50;
const HERO_SHIFT_Y = 4.5;

/** Shoulder outline measured on PORTRAIT: [y, left x, right x] in percent of the photo. */
const SHOULDERS: [number, number, number][] = [
  [72, 22.1, 81.9], [74, 17.2, 84.3], [76, 15.2, 88.4], [78, 13.7, 89.9], [80, 12.4, 91.1],
  [82, 11.5, 92.1], [84, 10.6, 93.1], [86, 10.0, 94.0], [88, 9.3, 94.9], [90, 8.7, 95.6],
  [92, 8.2, 96.3], [94, 7.7, 97.0], [96, 7.3, 97.5], [98, 6.8, 97.9], [100, 6.4, 98.1],
];

/** Photo percent to hero percent, matching the overscan and hero framing. */
const toHeroX = (c: number) => (50 + (c - 50) * OVERSCAN) * HERO_ZOOM - HERO_SHIFT_X;
const toHeroY = (c: number) => (50 + (c - 50) * OVERSCAN) * HERO_ZOOM - HERO_SHIFT_Y;

const HERO_BODY = SHOULDERS.map(([y, l, r]) => ({ y: toHeroY(y), l: toHeroX(l), r: toHeroX(r) }));

function bodyEdge(y: number, side: 'l' | 'r'): number {
  const first = HERO_BODY[0];
  if (y < first.y) return side === 'l' ? Infinity : -Infinity;
  for (let i = 1; i < HERO_BODY.length; i++) {
    const a = HERO_BODY[i - 1];
    const b = HERO_BODY[i];
    if (y <= b.y) return a[side] + ((b[side] - a[side]) * (y - a.y)) / (b.y - a.y);
  }
  return HERO_BODY[HERO_BODY.length - 1][side];
}

/** Covers everything outside both the circle and her shoulders, so only the circle and her body show. */
function heroMask(side: 'l' | 'r'): string {
  const pts: string[] = [];
  for (let y = 0; y <= 100; y += 0.5) {
    const half = Math.sqrt(Math.max(0, 2500 - (y - 50) ** 2));
    const x = side === 'l' ? Math.min(50 - half, bodyEdge(y, 'l')) : Math.max(50 + half, bodyEdge(y, 'r'));
    pts.push(`${x.toFixed(2)},${y}`);
  }
  const edge = side === 'l' ? 0 : 100;
  return `M${edge},0 L${pts.join(' L')} L${edge},100 Z`;
}

const HERO_MASK_LEFT = heroMask('l');
const HERO_MASK_RIGHT = heroMask('r');

/**
 * Nneka as a real person: a photographic portrait brought to life with three.js
 * (breathing, head movement, blinking, expression poses) whose lips follow her voice.
 * `variant="hero"` shows her large inside a circle with her shoulders fading into `backgroundColor`.
 */
export function AnimatedNneka({
  expression,
  level,
  size = 200,
  showAura = true,
  variant = 'round',
  backgroundColor = '#FDF8F6',
}: {
  expression: NnekaExpression;
  level?: number;
  size?: number;
  showAura?: boolean;
  variant?: 'round' | 'hero';
  backgroundColor?: string;
}) {
  const reduceMotion = useReduceMotion();
  const auraSize = showAura ? Math.round(size * 1.32) : size;
  const [portraitReady, setPortraitReady] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);
  const portraitFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!portraitReady) return;
    Animated.timing(portraitFade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [portraitFade, portraitReady]);

  if (variant === 'hero') {
    return (
      <View style={{ width: size, height: size, overflow: 'hidden' }}>
        <View
          style={{
            position: 'absolute',
            width: size * HERO_ZOOM,
            height: size * HERO_ZOOM,
            left: (-size * HERO_SHIFT_X) / 100,
            top: (-size * HERO_SHIFT_Y) / 100,
            overflow: 'hidden',
          }}
        >
          <Image source={PORTRAIT} style={[StyleSheet.absoluteFill, styles.overscan]} accessibilityIgnoresInvertColors />
          {!portraitFailed ? (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: portraitFade }]}>
              <PortraitLayer
                expression={expression}
                level={level}
                reduceMotion={reduceMotion}
                onReady={() => setPortraitReady(true)}
                onFail={() => setPortraitFailed(true)}
              />
            </Animated.View>
          ) : null}
        </View>
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none">
          <Path d={HERO_MASK_LEFT} fill={backgroundColor} />
          <Path d={HERO_MASK_RIGHT} fill={backgroundColor} />
        </Svg>
        <LinearGradient
          pointerEvents="none"
          colors={[withAlpha(backgroundColor, 0), withAlpha(backgroundColor, 0.85), backgroundColor]}
          locations={[0, 0.65, 1]}
          style={styles.heroFade}
        />
      </View>
    );
  }

  return (
    <View style={{ width: auraSize, height: auraSize, alignItems: 'center', justifyContent: 'center' }}>
      {showAura ? <AuraLayer expression={expression} level={level} reduceMotion={reduceMotion} /> : null}
      <View style={[styles.portrait, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image
          source={PORTRAIT}
          style={[StyleSheet.absoluteFill, styles.overscan]}
          accessibilityIgnoresInvertColors
        />
        {!portraitFailed ? (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: portraitFade }]}>
            <PortraitLayer
              expression={expression}
              level={level}
              reduceMotion={reduceMotion}
              onReady={() => setPortraitReady(true)}
              onFail={() => setPortraitFailed(true)}
            />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

/** `#RRGGBB` plus an alpha, for gradients that fade to the page colour. */
function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const styles = StyleSheet.create({
  heroFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '24%',
  },
  portrait: {
    overflow: 'hidden',
    backgroundColor: '#EFCFB3',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  overscan: {
    transform: [{ scale: OVERSCAN }],
  },
});
