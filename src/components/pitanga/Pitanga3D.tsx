'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  computePitangaSquashScale,
  evalPitangaSurface,
  resolvePitangaEyeMode,
  sampleFrontFacePoint,
} from './pitangaGeometry';

export type PitangaState = 'idle' | 'curious' | 'thinking' | 'celebrating' | 'alert' | 'sleeping';

interface Pitanga3DProps {
  state?: PitangaState;
  collarColor?: string;
  size?: number;
  hovered?: boolean;
  className?: string;
  onClick?: () => void;
}

let cachedSoftwareGl: boolean | null = null;
function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

/**
 * Generates deterministic tileable felted-wool plush textures calibrated so
 * directional studio light sculpts the 6 meringue flutes without clipping to flat white.
 */
function createFeltedWoolTextures(anisotropy: number) {
  const dim = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = dim;
  colorCanvas.height = dim;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = dim;
  bumpCanvas.height = dim;
  const bCtx = bumpCanvas.getContext('2d');

  let seed = 94217;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (cCtx && bCtx) {
    // Rich warm-ivory wool base (#ECE6DB) so highlights stay luminous without washing out flutes
    cCtx.fillStyle = '#ECE6DB';
    cCtx.fillRect(0, 0, dim, dim);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, dim, dim);

    // Subtle cloudy wool-fleece mottling (seamless wrap)
    for (let i = 0; i < 180; i++) {
      const x = rand() * dim;
      const y = rand() * dim;
      const r = 7 + rand() * 16;
      const warm = rand() > 0.5;
      const cAlpha = 0.045 + rand() * 0.05;
      const bVal = Math.round(104 + rand() * 48);

      for (const ox of [-dim, 0, dim]) {
        for (const oy of [-dim, 0, dim]) {
          const cx = x + ox;
          const cy = y + oy;
          if (cx + r < 0 || cx - r > dim || cy + r < 0 || cy - r > dim) continue;

          cCtx.fillStyle = warm
            ? `rgba(255, 252, 245, ${cAlpha})`
            : `rgba(196, 186, 172, ${cAlpha})`;
          cCtx.beginPath();
          cCtx.arc(cx, cy, r, 0, Math.PI * 2);
          cCtx.fill();

          bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.25)`;
          bCtx.beginPath();
          bCtx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
          bCtx.fill();
        }
      }
    }

    // Fine felted wool micro-fibers
    cCtx.lineCap = 'round';
    bCtx.lineCap = 'round';
    for (let i = 0; i < 1600; i++) {
      const x = rand() * dim;
      const y = rand() * dim;
      const len = 3 + rand() * 8;
      const ang = rand() * Math.PI * 2;
      const dx = Math.cos(ang) * len;
      const dy = Math.sin(ang) * len;
      const bright = rand() > 0.48;
      const bLum = bright ? 174 + Math.round(rand() * 62) : 54 + Math.round(rand() * 52);

      for (const ox of [-dim, 0, dim]) {
        for (const oy of [-dim, 0, dim]) {
          const sx = x + ox;
          const sy = y + oy;
          if (sx < -12 || sx > dim + 12 || sy < -12 || sy > dim + 12) continue;

          cCtx.strokeStyle = bright
            ? 'rgba(255, 253, 248, 0.28)'
            : 'rgba(176, 166, 152, 0.2)';
          cCtx.lineWidth = 0.8 + rand() * 0.7;
          cCtx.beginPath();
          cCtx.moveTo(sx, sy);
          cCtx.lineTo(sx + dx, sy + dy);
          cCtx.stroke();

          bCtx.strokeStyle = `rgba(${bLum}, ${bLum}, ${bLum}, 0.48)`;
          bCtx.lineWidth = 0.95 + rand() * 0.85;
          bCtx.beginPath();
          bCtx.moveTo(sx, sy);
          bCtx.lineTo(sx + dx, sy + dy);
          bCtx.stroke();
        }
      }
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(3.2, 2.8);
  colorMap.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 2.8);
  bumpMap.anisotropy = anisotropy;

  return { colorMap, bumpMap };
}

function createContactShadowTexture() {
  const dim = 128;
  const c = document.createElement('canvas');
  c.width = dim;
  c.height = dim;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(dim / 2, dim / 2, 4, dim / 2, dim / 2, dim * 0.48);
    grad.addColorStop(0, 'rgba(31, 23, 20, 0.36)');
    grad.addColorStop(0.52, 'rgba(31, 23, 20, 0.14)');
    grad.addColorStop(1, 'rgba(31, 23, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, dim, dim);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRoundedArcGroup(
  radius: number,
  tube: number,
  arcAngle: number,
  mat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, 10, 24, arcAngle),
    mat
  );
  const startAngle = (Math.PI - arcAngle) * 0.5;
  torus.rotation.z = startAngle;

  const capGeom = new THREE.SphereGeometry(tube, 10, 10);
  const capA = new THREE.Mesh(capGeom, mat);
  capA.position.set(Math.cos(startAngle) * radius, Math.sin(startAngle) * radius, 0);
  const capB = new THREE.Mesh(capGeom, mat);
  capB.position.set(
    Math.cos(startAngle + arcAngle) * radius,
    Math.sin(startAngle + arcAngle) * radius,
    0
  );

  group.add(torus, capA, capB);
  return group;
}

export function Pitanga3D({
  state = 'idle',
  collarColor = '#E24A24',
  size = 84,
  hovered = false,
  className = '',
  onClick,
}: Pitanga3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<PitangaState>(state);
  const hoveredRef = useRef<boolean>(hovered);
  const sizeRef = useRef<number>(size);
  const collarColorRef = useRef<string>(collarColor);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const collarMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const faceApiRef = useRef<{
    setState: (s: PitangaState) => void;
    triggerHappyHop: () => void;
  } | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    stateRef.current = state;
    faceApiRef.current?.setState(state);
  }, [state]);

  useEffect(() => {
    const prev = hoveredRef.current;
    hoveredRef.current = hovered;
    if (hovered && !prev && stateRef.current !== 'sleeping') {
      faceApiRef.current?.triggerHappyHop();
    }
  }, [hovered]);

  useEffect(() => {
    collarColorRef.current = collarColor;
    const mat = collarMatRef.current;
    if (!mat) return;
    mat.color.set(collarColor);
    const sheenTint = new THREE.Color(collarColor).lerp(new THREE.Color('#FFD2BE'), 0.35);
    mat.sheenColor.copy(sheenTint);
    mat.needsUpdate = true;
  }, [collarColor]);

  // Decoupled resize effect: updates renderer dimensions without recreating the WebGL context
  useEffect(() => {
    sizeRef.current = size;
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setSize(size, size);
    renderer.domElement.style.width = `${size}px`;
    renderer.domElement.style.height = `${size}px`;
  }, [size]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialSize = sizeRef.current;
    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    rendererRef.current = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initialSize, initialSize);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = `${initialSize}px`;
    renderer.domElement.style.height = `${initialSize}px`;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 30);
    camera.position.set(0.05, 0.14, 5.25);
    camera.lookAt(0.05, 0.08, 0);

    // Studio environment for authentic glossy obsidian eye reflections & balanced wool fill
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Sculpted directional studio 3-point rig so all 6 scalloped flutes & plush collar pop cleanly
    const hemi = new THREE.HemisphereLight('#F4F6FA', '#9A8E80', 0.68);
    const keyLight = new THREE.DirectionalLight('#FFF8EE', 1.25);
    keyLight.position.set(2.5, 2.8, 2.3);
    const fillLight = new THREE.DirectionalLight('#E9EFF8', 0.34);
    fillLight.position.set(-2.6, 0.7, 2.0);
    const rimLight = new THREE.DirectionalLight('#FFF4E4', 0.58);
    rimLight.position.set(-1.8, 2.1, -2.6);
    scene.add(hemi, keyLight, fillLight, rimLight);

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const { colorMap: woolColorMap, bumpMap: woolBumpMap } = createFeltedWoolTextures(maxAniso);
    const contactShadowTex = createContactShadowTexture();

    // Sample exact front-cheek eye anchors so eyes and sockets match geometry 1:1
    const eyeV = 0.42;
    const leftAnchor = sampleFrontFacePoint(-0.255, eyeV);
    const rightAnchor = sampleFrontFacePoint(0.255, eyeV);

    // 1. Primary sculpted felted-wool meringue body (6 plump swirling flutes)
    const rSegs = 52;
    const hSegs = 40;
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];

    for (let iy = 0; iy <= hSegs; iy++) {
      const v = iy / hSegs;
      for (let ix = 0; ix <= rSegs; ix++) {
        const u = ix / rSegs;
        const p = evalPitangaSurface(u, v);
        pos.push(p.x, p.y, p.z);
        uv.push(u * 2.2, v * 2.0);

        // Rich sculpted ambient occlusion in the 6 flute valleys, collar seams, bottom & eye sockets
        const valleyAo = Math.max(0, -p.fluteWave) * 0.28 * p.fluteEnv;
        const collarUpperTuck = 0.22 * Math.exp(-Math.pow((v - 0.31) / 0.025, 2));
        const collarLowerTuck = 0.24 * Math.exp(-Math.pow((v - 0.165) / 0.025, 2));
        const undersideAo = 0.22 * Math.exp(-Math.pow(v / 0.12, 2));

        // Subtle plush socket shadow right around each obsidian eye
        const dEyeL = Math.hypot((p.x - leftAnchor.x) * 1.1, (p.y - leftAnchor.y) * 0.85, (p.z - leftAnchor.z) * 1.3);
        const dEyeR = Math.hypot((p.x - rightAnchor.x) * 1.1, (p.y - rightAnchor.y) * 0.85, (p.z - rightAnchor.z) * 1.3);
        const socketAo =
          0.18 * Math.exp(-Math.pow(dEyeL / 0.145, 2)) +
          0.18 * Math.exp(-Math.pow(dEyeR / 0.145, 2));

        const totalAo = Math.min(0.46, valleyAo + collarUpperTuck + collarLowerTuck + undersideAo + socketAo);
        // Clean warm-ivory wool shading (subtle warm-taupe in valleys, zero pink blush)
        const r = 1.0 - totalAo * 0.42;
        const g = 0.99 - totalAo * 0.48;
        const b = 0.972 - totalAo * 0.56;
        col.push(r, g, b);
      }
    }

    const row = rSegs + 1;
    for (let iy = 0; iy < hSegs; iy++) {
      for (let ix = 0; ix < rSegs; ix++) {
        const a = iy * row + ix;
        idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    }

    const bodyGeom = new THREE.BufferGeometry();
    bodyGeom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bodyGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    bodyGeom.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    bodyGeom.setIndex(idx);
    bodyGeom.computeVertexNormals();

    // 2. Thick chunky plush vermilion-coral wool band (with rounded tuck seams & ivory cushion below)
    const cPos: number[] = [];
    const cUv: number[] = [];
    const cCol: number[] = [];
    const cIdx: number[] = [];
    const cH = 14;
    for (let iy = 0; iy <= cH; iy++) {
      const tv = iy / cH;
      const vBase = 0.168 + tv * 0.138;
      const thick = 0.012 + Math.pow(Math.sin(tv * Math.PI), 0.46) * 0.064;
      const edgeAo = 0.72 + 0.28 * Math.pow(Math.sin(tv * Math.PI), 0.44);
      for (let ix = 0; ix <= rSegs; ix++) {
        const u = ix / rSegs;
        const theta = u * Math.PI * 2;
        const frontDip = -0.012 * Math.max(0, Math.sin(theta));
        const p = evalPitangaSurface(u, vBase + frontDip);
        cPos.push(
          p.x + Math.cos(theta) * thick,
          p.y,
          p.z + Math.sin(theta) * thick
        );
        cUv.push(u * 3.5, tv * 0.9);
        cCol.push(edgeAo, edgeAo, edgeAo);
      }
    }
    for (let iy = 0; iy < cH; iy++) {
      for (let ix = 0; ix < rSegs; ix++) {
        const a = iy * row + ix;
        cIdx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    }
    const collarGeom = new THREE.BufferGeometry();
    collarGeom.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    collarGeom.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    collarGeom.setAttribute('color', new THREE.Float32BufferAttribute(cCol, 3));
    collarGeom.setIndex(cIdx);
    collarGeom.computeVertexNormals();

    // Matte felted wool body with subtle velvety fleece sheen & elastic swirl-tip shader
    const tipUniforms = {
      uBendX: { value: 0 },
      uBendY: { value: 0 },
    };

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: woolColorMap,
      bumpMap: woolBumpMap,
      bumpScale: 0.028,
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
      sheen: 0.48,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#FFFBF2'),
      envMapIntensity: 0.28,
    });
    bodyMat.customProgramCacheKey = () => 'pitanga-wool-tip-bend-v1';
    bodyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uBendX = tipUniforms.uBendX;
      shader.uniforms.uBendY = tipUniforms.uBendY;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uBendX;
          uniform float uBendY;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float pitangaV = clamp(uv.y * 0.5, 0.0, 1.0);
          float pitangaTipMask = pow(max(0.0, (pitangaV - 0.56) / 0.44), 1.6);
          transformed.x += uBendX * pitangaTipMask;
          transformed.y += uBendY * pitangaTipMask;`
        );
    };

    // Rich saturated vermilion-coral plush band (never pale pastel salmon)
    const initialCollar = collarColorRef.current;
    const collarMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCollar),
      bumpMap: woolBumpMap,
      bumpScale: 0.03,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.3,
      sheenRoughness: 0.74,
      sheenColor: new THREE.Color(initialCollar).lerp(new THREE.Color('#FFD2BE'), 0.35),
      envMapIntensity: 0.22,
    });
    collarMatRef.current = collarMat;

    // Grounded contact shadow disc directly beneath Pitanga
    const shadowGeom = new THREE.PlaneGeometry(1.95, 1.95);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    });
    const shadowMesh = new THREE.Mesh(shadowGeom, shadowMat);
    shadowMesh.rotation.x = -Math.PI * 0.5;
    shadowMesh.position.set(0.04, -0.95, 0.02);
    scene.add(shadowMesh);

    const rig = new THREE.Group();
    rig.position.set(0, -0.92, 0);
    const squash = new THREE.Group();
    const modelOffset = new THREE.Group();
    modelOffset.position.set(0, 0.92, 0);
    squash.add(modelOffset);
    rig.add(squash);
    scene.add(rig);

    const bodyMesh = new THREE.Mesh(bodyGeom, bodyMat);
    const collarMesh = new THREE.Mesh(collarGeom, collarMat);
    modelOffset.add(bodyMesh, collarMesh);

    // 3. Minimalist iconic Pitanga eyes anchored directly to sampled front-cheek surface (ZERO clipping!)
    const face = new THREE.Group();
    modelOffset.add(face);

    const normalEyes = new THREE.Group();
    const happyEyes = new THREE.Group();
    const sleepEyes = new THREE.Group();
    face.add(normalEyes, happyEyes, sleepEyes);

    // Ultra-glossy obsidian glass eyes contrasting crisply against matte wool
    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#090707'),
      roughness: 0.03,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.8,
    });
    const catchlightMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
    });
    const arcInkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#14100E'),
      roughness: 0.3,
      metalness: 0.0,
    });

    const eyeCapsuleGeom = new THREE.CapsuleGeometry(0.095, 0.165, 10, 16);
    const catchlightGeom = new THREE.CapsuleGeometry(0.017, 0.092, 6, 10);

    const disposableGeoms: THREE.BufferGeometry[] = [
      bodyGeom,
      collarGeom,
      shadowGeom,
      eyeCapsuleGeom,
      catchlightGeom,
    ];

    const eyeAnchors = [
      { pt: leftAnchor, yaw: -0.22 },
      { pt: rightAnchor, yaw: 0.22 },
    ];

    eyeAnchors.forEach(({ pt, yaw }) => {
      // Glossy tall vertical obsidian capsule eye proud of the plush cheek
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(pt.x, pt.y, pt.z + 0.015);
      eyeGroup.rotation.set(-0.05, yaw, 0);

      const capsule = new THREE.Mesh(eyeCapsuleGeom, eyeMat);
      capsule.scale.set(0.95, 1.0, 0.65);

      // Elongated vertical glossy pill catchlight (matching 00:05-00:06 & 00:25-00:27)
      const strip = new THREE.Mesh(catchlightGeom, catchlightMat);
      strip.position.set(-0.028, 0.02, 0.058);
      strip.scale.set(0.92, 1.0, 0.35);

      eyeGroup.add(capsule, strip);
      normalEyes.add(eyeGroup);

      // Delicate symmetrical ^ ^ happy eyes positioned cleanly in front of the plush cheek
      const happyArc = buildRoundedArcGroup(0.095, 0.021, Math.PI * 0.82, arcInkMat);
      happyArc.position.set(pt.x, pt.y - 0.04, pt.z + 0.055);
      happyArc.rotation.set(0, yaw, 0);
      happyArc.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          disposableGeoms.push((child as THREE.Mesh).geometry);
        }
      });
      happyEyes.add(happyArc);

      // Calm downward sleeping arcs
      const sleepArc = buildRoundedArcGroup(0.09, 0.02, Math.PI * 0.78, arcInkMat);
      sleepArc.position.set(pt.x, pt.y + 0.025, pt.z + 0.055);
      sleepArc.rotation.set(0, yaw, Math.PI);
      sleepArc.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          disposableGeoms.push((child as THREE.Mesh).geometry);
        }
      });
      sleepEyes.add(sleepArc);
    });

    const spring = {
      y: 0,
      vy: 0,
      sy: 1,
      wiggle: 0,
      happyFlash: 0,
      secondHopTimer: 0,
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let prevEyeMode: 'normal' | 'happy' | 'sleep' | null = null;
    let eyeSwapTimer = 0;

    const syncEyeVisibility = () => {
      const mode = resolvePitangaEyeMode(stateRef.current, spring.happyFlash > 0);
      if (prevEyeMode !== null && prevEyeMode !== mode && !reducedMotion) {
        // Trigger quick 80ms mini-squash on face to mask mesh swap organically
        eyeSwapTimer = 0.08;
      }
      prevEyeMode = mode;
      normalEyes.visible = mode === 'normal';
      happyEyes.visible = mode === 'happy';
      sleepEyes.visible = mode === 'sleep';
      el.dataset.pitangaState = stateRef.current;
      el.dataset.pitangaEyes = mode;
    };

    const applyStateTransition = (s: PitangaState) => {
      if (s === 'celebrating') {
        spring.vy = 5.4;
        spring.wiggle = 1.0;
        spring.happyFlash = 1.6;
        spring.secondHopTimer = 0.32;
      } else if (s === 'alert') {
        spring.vy = 4.2;
        spring.wiggle = 0.55;
      } else if (s === 'curious') {
        spring.vy = 2.2;
        spring.wiggle = 0.3;
      }
      syncEyeVisibility();
    };

    const triggerHappyHop = () => {
      spring.vy = 3.6;
      spring.wiggle = 0.7;
      spring.happyFlash = 0.95;
      syncEyeVisibility();
    };

    faceApiRef.current = {
      setState: applyStateTransition,
      triggerHappyHop,
    };
    syncEyeVisibility();

    let px = 0;
    let py = 0;
    const onMove = (e: PointerEvent) => {
      px = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      py = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let isVisible = true;
    const io = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    io.observe(el);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let last = performance.now();

    // Asymmetric blink state (~60ms close + ~110ms open = 170ms)
    let blinkTimer = 3.0;
    let blinkElapsed = -1;
    const BLINK_CLOSE_S = 0.06;
    const BLINK_OPEN_S = 0.11;
    const BLINK_TOTAL_S = BLINK_CLOSE_S + BLINK_OPEN_S;

    // Elastic swirl-tip secondary motion spring
    const tipSpring = { bx: 0, vx: 0, by: 0, vy: 0 };
    let prevRigRotZ = 0;

    // Independent eye gaze micro-saccade state
    const eyeGaze = { x: 0, y: 0 };
    let saccadeTimer = 1.4;
    let saccadeX = 0;
    let saccadeY = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (!document.hidden && isVisible) {
        const t = now * 0.001;
        const s = stateRef.current;

        if (spring.secondHopTimer > 0) {
          spring.secondHopTimer -= dt;
          if (spring.secondHopTimer <= 0 && s === 'celebrating') {
            spring.vy = Math.max(spring.vy, 4.4);
          }
        }

        if (spring.happyFlash > 0) {
          spring.happyFlash = Math.max(0, spring.happyFlash - dt);
          syncEyeVisibility();
        }

        spring.wiggle = Math.max(0, spring.wiggle - dt * 1.45);

        const idleBob = reducedMotion
          ? 0
          : s === 'sleeping'
            ? -0.05
            : Math.max(0, Math.sin(t * 2.5)) * 0.032;
        const targetY = idleBob;
        spring.vy += ((targetY - spring.y) * 150 - spring.vy * 11.2) * dt;
        spring.y += spring.vy * dt;
        if (spring.y < -0.07) {
          spring.y = -0.07;
          if (spring.vy < 0) spring.vy *= -0.28;
        }

        const breath = reducedMotion
          ? 0
          : s === 'sleeping'
            ? Math.sin(t * 1.6) * 0.035 - 0.05
            : Math.sin(t * 2.6) * 0.028;
        const velocityStretch = Math.max(-0.18, Math.min(0.22, spring.vy * 0.042));
        const targetSy = 1 + breath + velocityStretch;
        spring.sy += (targetSy - spring.sy) * (1 - Math.exp(-15 * dt));

        const { sx, sy, sz } = computePitangaSquashScale(spring.sy);
        squash.scale.set(sx, sy, sz);

        const hopHeight = Math.max(0, spring.y);
        rig.position.y = -0.92 + spring.y;
        const shadowScale = Math.max(0.68, (1 - hopHeight * 0.65) * sx);
        shadowMesh.scale.set(shadowScale, shadowScale, 1);
        shadowMat.opacity = Math.max(0.25, 0.88 - hopHeight * 0.9);

        const wiggleTilt =
          spring.wiggle > 0 && !reducedMotion
            ? Math.sin(t * 15) * 0.14 * spring.wiggle
            : 0;
        const targetRotY =
          s === 'sleeping' ? 0 : px * 0.22 + (s === 'curious' ? 0.08 : 0);
        const targetRotX = s === 'sleeping' ? 0.12 : py * 0.07;
        const targetRotZ =
          s === 'thinking'
            ? Math.sin(t * 4.2) * 0.11
            : s === 'curious'
              ? -0.08 - px * 0.06
              : -px * 0.07 + wiggleTilt;

        const rotLerp = 1 - Math.exp(-8.5 * dt);
        rig.rotation.y += (targetRotY - rig.rotation.y) * rotLerp;
        rig.rotation.x += (targetRotX - rig.rotation.x) * rotLerp;
        rig.rotation.z += (targetRotZ - rig.rotation.z) * rotLerp;

        // Secondary elastic follow-through on upper meringue swirl tip (v > 0.56)
        if (!reducedMotion) {
          const rigAngVelZ = (rig.rotation.z - prevRigRotZ) / dt;
          prevRigRotZ = rig.rotation.z;
          const targetBendX = Math.max(
            -0.14,
            Math.min(0.14, -rig.rotation.z * 0.42 - rigAngVelZ * 0.045)
          );
          const targetBendY = Math.max(-0.08, Math.min(0.08, -spring.vy * 0.018));

          tipSpring.vx += ((targetBendX - tipSpring.bx) * 135 - tipSpring.vx * 11.5) * dt;
          tipSpring.bx += tipSpring.vx * dt;
          tipSpring.vy += ((targetBendY - tipSpring.by) * 145 - tipSpring.vy * 12) * dt;
          tipSpring.by += tipSpring.vy * dt;

          tipUniforms.uBendX.value = tipSpring.bx;
          tipUniforms.uBendY.value = tipSpring.by;
        } else {
          tipUniforms.uBendX.value = 0;
          tipUniforms.uBendY.value = 0;
        }

        // Quick 80ms mini-squash on face group when swapping eye meshes
        if (eyeSwapTimer > 0 && !reducedMotion) {
          eyeSwapTimer = Math.max(0, eyeSwapTimer - dt);
          const p = 1 - eyeSwapTimer / 0.08;
          const pulse = Math.sin(p * Math.PI);
          face.scale.set(1 + pulse * 0.075, 1 - pulse * 0.16, 1);
        } else {
          face.scale.set(1, 1, 1);
        }

        // Independent eye gaze micro-saccade + asymmetric blink
        if (normalEyes.visible && !reducedMotion) {
          saccadeTimer -= dt;
          if (saccadeTimer <= 0) {
            saccadeTimer = 1.1 + Math.random() * 1.4;
            saccadeX = (Math.random() - 0.5) * 0.009;
            saccadeY = (Math.random() - 0.5) * 0.006;
          }
          const baseEyeX =
            s === 'thinking' ? 0.013 : s === 'sleeping' ? 0 : px * 0.018;
          const baseEyeY =
            s === 'thinking' ? 0.01 : s === 'sleeping' ? 0 : -py * 0.012;
          const targetEyeX = Math.max(-0.02, Math.min(0.02, baseEyeX + saccadeX));
          const targetEyeY = Math.max(-0.014, Math.min(0.014, baseEyeY + saccadeY));
          const eyeLerp = 1 - Math.exp(-16 * dt);
          eyeGaze.x += (targetEyeX - eyeGaze.x) * eyeLerp;
          eyeGaze.y += (targetEyeY - eyeGaze.y) * eyeLerp;
          normalEyes.position.set(eyeGaze.x, eyeGaze.y, 0);

          blinkTimer -= dt;
          if (blinkTimer <= 0 && blinkElapsed < 0) {
            blinkElapsed = 0;
            blinkTimer = 2.8 + Math.random() * 2.4;
          }

          if (blinkElapsed >= 0) {
            blinkElapsed += dt;
            let blinkY = 1;
            if (blinkElapsed < BLINK_CLOSE_S) {
              // Fast ~60ms ease-in lid close
              const p = blinkElapsed / BLINK_CLOSE_S;
              blinkY = Math.max(0.06, 1 - p * p * 0.94);
            } else if (blinkElapsed < BLINK_TOTAL_S) {
              // Smooth ~110ms ease-out lid open
              const p = (blinkElapsed - BLINK_CLOSE_S) / BLINK_OPEN_S;
              const eased = 1 - Math.pow(1 - p, 2.2);
              blinkY = 0.06 + eased * 0.94;
            } else {
              blinkElapsed = -1;
              blinkY = 1;
            }
            const blinkX = 1 + (1 - blinkY) * 0.08;
            normalEyes.children.forEach((eye) => {
              eye.scale.set(blinkX, blinkY, 1);
            });
          } else {
            normalEyes.children.forEach((eye) => {
              eye.scale.set(1, 1, 1);
            });
          }
        } else {
          normalEyes.position.set(0, 0, 0);
          normalEyes.children.forEach((eye) => {
            eye.scale.set(1, 1, 1);
          });
        }

        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    renderer.render(scene, camera);
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      rendererRef.current = null;
      collarMatRef.current = null;
      faceApiRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      const disposedGeoms = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        const meshLike = obj as THREE.Mesh;
        if (meshLike.geometry && !disposedGeoms.has(meshLike.geometry)) {
          disposedGeoms.add(meshLike.geometry);
          meshLike.geometry.dispose();
        }
        if (meshLike.material) {
          const mats = Array.isArray(meshLike.material)
            ? meshLike.material
            : [meshLike.material];
          for (const mat of mats) {
            if (!disposedMats.has(mat)) {
              disposedMats.add(mat);
              mat.dispose();
            }
          }
        }
      });
      disposableGeoms.forEach((g) => {
        if (!disposedGeoms.has(g)) {
          disposedGeoms.add(g);
          g.dispose();
        }
      });
      woolColorMap.dispose();
      woolBumpMap.dispose();
      contactShadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Assistente Pitanga"
        style={{ width: size, height: size }}
        className={`rounded-full bg-[#F7F4ED] border border-[#1F1714]/10 shadow-sm flex items-center justify-center ${className}`}
      >
        <svg viewBox="0 0 100 100" className="w-[88%] h-[88%]">
          <ellipse cx="50" cy="88" rx="22" ry="5" fill="#1F1714" fillOpacity="0.14" />
          <path
            d="M66 15C56 18 47 25 41 33C31 38 22 49 22 63C22 77 34 86 50 86C66 86 78 77 78 63C78 51 71 42 64 36C69 29 73 20 66 15Z"
            fill="#F7F4ED"
            stroke="#D8D0C4"
            strokeWidth="1.6"
          />
          <path
            d="M23 65C32 70 41 72 50 72C59 72 68 70 77 65L75.5 74.5C67 79 58.5 81 50 81C41.5 81 33 79 24.5 74.5L23 65Z"
            fill={collarColor}
          />
          <rect x="37" y="48" width="6.5" height="13.5" rx="3.25" fill="#0D0A09" />
          <rect x="38.7" y="51" width="1.7" height="6.2" rx="0.85" fill="#FFFFFF" />
          <rect x="56.5" y="48" width="6.5" height="13.5" rx="3.25" fill="#0D0A09" />
          <rect x="58.2" y="51" width="1.7" height="6.2" rx="0.85" fill="#FFFFFF" />
        </svg>
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="pitanga-3d-canvas"
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label="Assistente Pitanga"
      style={{ width: size, height: size }}
      className={`cursor-pointer select-none ${className}`}
    />
  );
}
