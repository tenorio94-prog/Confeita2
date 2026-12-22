'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export type PitangaState = 'idle' | 'curious' | 'thinking' | 'celebrating' | 'alert' | 'sleeping';

interface Pitanga3DProps {
  state?: PitangaState;
  collarColor?: string;
  size?: number;
  className?: string;
  onClick?: () => void;
}

function createPixarMatCap(hiHex: string, midHex: string, shadowHex: string, rimHex: string) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = shadowHex;
    ctx.fillRect(0, 0, size, size);
    const main = ctx.createRadialGradient(size * 0.36, size * 0.3, size * 0.04, size * 0.48, size * 0.48, size * 0.54);
    main.addColorStop(0, hiHex);
    main.addColorStop(0.45, midHex);
    main.addColorStop(0.84, shadowHex);
    main.addColorStop(1, shadowHex);
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
    const bounce = ctx.createRadialGradient(size * 0.72, size * 0.78, 2, size * 0.68, size * 0.72, size * 0.34);
    bounce.addColorStop(0, rimHex + '55');
    bounce.addColorStop(1, rimHex + '00');
    ctx.fillStyle = bounce;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
    const rim = ctx.createRadialGradient(size / 2, size / 2, size * 0.34, size / 2, size / 2, size * 0.5);
    rim.addColorStop(0, rimHex + '00');
    rim.addColorStop(0.75, rimHex + '28');
    rim.addColorStop(0.96, rimHex + 'AA');
    rim.addColorStop(1, rimHex + 'CC');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
    const spec = ctx.createRadialGradient(size * 0.33, size * 0.27, 2, size * 0.33, size * 0.27, size * 0.16);
    spec.addColorStop(0, '#FFFFFFAA');
    spec.addColorStop(1, '#FFFFFF00');
    ctx.fillStyle = spec;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex) (tex as unknown as { colorSpace: string }).colorSpace = 'srgb';
  return tex;
}

function makeCollarMatCap(baseHex: string) {
  const n = parseInt(baseHex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  const hex = (rr: number, gg: number, bb: number) => '#' + cl(rr) + cl(gg) + cl(bb);
  return createPixarMatCap(hex(r + 65, g + 58, b + 48), baseHex, hex(r * 0.62, g * 0.5, b * 0.52), hex(r + 95, g + 80, b + 65));
}

function evalPitangaSurface(u: number, v: number) {
  const theta = u * Math.PI * 2;
  const tipCurl = Math.pow(Math.max(0, (v - 0.72) / 0.28), 2);
  const y = -0.84 + v * 1.9 - tipCurl * 0.24;
  let baseR: number;
  if (v < 0.16) baseR = Math.pow(Math.sin((v / 0.16) * Math.PI * 0.5), 0.52) * 0.85;
  else if (v < 0.42) baseR = 0.85 + 0.11 * Math.sin(((v - 0.16) / 0.26) * Math.PI * 0.55);
  else if (v < 0.85) {
    const t = (v - 0.42) / 0.43;
    baseR = 0.96 * Math.pow(1 - t * 0.78, 1.02) * (1 + 0.12 * Math.sin(t * Math.PI));
  } else baseR = 0.22 * Math.cos(((v - 0.85) / 0.15) * Math.PI * 0.5);
  const bendT = Math.max(0, (v - 0.36) / 0.64);
  const bendX = Math.pow(bendT, 1.68) * 0.66;
  const bendZ = -Math.pow(bendT, 1.8) * 0.06;
  const twist = v * 1.35;
  const aboveCollar = v < 0.27 ? 0 : Math.sin(Math.min(1, (v - 0.27) / 0.24) * Math.PI * 0.5);
  const fluteEnv = Math.sin(Math.PI * Math.pow(v, 0.86)) * aboveCollar;
  const frontDist = Math.abs(Math.atan2(Math.sin(theta - Math.PI * 0.5), Math.cos(theta - Math.PI * 0.5)));
  const frontZone = Math.exp(-Math.pow(frontDist / 0.82, 2)) * Math.exp(-Math.pow((v - 0.44) / 0.18, 2));
  const fluteWave = Math.pow((Math.cos(5 * (theta - twist)) + 1) * 0.5, 0.65) * 2 - 1;
  const r = Math.max(0.0005, baseR * (1 + 0.135 * fluteEnv * (1 - 0.65 * frontZone) * fluteWave));
  return { x: bendX + Math.cos(theta) * r, y, z: bendZ + Math.sin(theta) * r, fluteWave, fluteEnv };
}

export function Pitanga3D({
  state = 'idle',
  collarColor = '#E64825',
  size = 84,
  className = '',
  onClick,
}: Pitanga3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<PitangaState>(state);
  const collarMatRef = useRef<THREE.MeshMatcapMaterial | null>(null);
  const faceApiRef = useRef<{ setState: (s: PitangaState) => void } | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    stateRef.current = state;
    faceApiRef.current?.setState(state);
  }, [state]);

  useEffect(() => {
    const mat = collarMatRef.current;
    if (!mat) return;
    const prev = mat.matcap;
    mat.matcap = makeCollarMatCap(collarColor);
    mat.needsUpdate = true;
    prev?.dispose();
  }, [collarColor]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(size, size);
    if ('outputColorSpace' in renderer) (renderer as unknown as { outputColorSpace: string }).outputColorSpace = 'srgb';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 30);
    camera.position.set(0, 0.14, 4.85);

    const creamMatCap = createPixarMatCap('#FFFFFF', '#FFF7EC', '#E7BFA6', '#FFFDF8');
    const collarMatCap = makeCollarMatCap(collarColor);
    const eyeMatCap = createPixarMatCap('#665B56', '#1B1513', '#090707', '#3D322E');

    const rSegs = 40;
    const hSegs = 32;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    for (let iy = 0; iy <= hSegs; iy++) {
      const v = iy / hSegs;
      for (let ix = 0; ix <= rSegs; ix++) {
        const p = evalPitangaSurface(ix / rSegs, v);
        pos.push(p.x, p.y, p.z);
        const shade =
          Math.max(0, -p.fluteWave) * 0.11 * p.fluteEnv +
          0.1 * Math.exp(-Math.pow((v - 0.29) / 0.024, 2)) +
          0.09 * Math.exp(-Math.pow((v - 0.14) / 0.024, 2));
        let r = 1 - shade * 0.45;
        let g = 0.99 - shade * 0.85;
        let b = 0.97 - shade * 1.05;
        const dL = Math.hypot(p.x + 0.42, (p.y + 0.19) * 1.45, (p.z - 0.85) * 1.2);
        const dR = Math.hypot(p.x - 0.42, (p.y + 0.19) * 1.45, (p.z - 0.85) * 1.2);
        const blush = Math.min(1, Math.exp(-Math.pow(dL / 0.19, 2)) + Math.exp(-Math.pow(dR / 0.19, 2)));
        if (blush > 0.01) {
          g = g * (1 - blush * 0.34) + 0.56 * (blush * 0.34);
          b = b * (1 - blush * 0.36) + 0.52 * (blush * 0.36);
        }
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
    bodyGeom.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    bodyGeom.setIndex(idx);
    bodyGeom.computeVertexNormals();

    const cPos: number[] = [];
    const cCol: number[] = [];
    const cIdx: number[] = [];
    const cH = 10;
    for (let iy = 0; iy <= cH; iy++) {
      const tv = iy / cH;
      const v = 0.145 + tv * 0.14;
      const thick = 0.008 + Math.pow(Math.sin(tv * Math.PI), 0.6) * 0.032;
      const edge = 0.88 + 0.12 * Math.pow(Math.sin(tv * Math.PI), 0.5);
      for (let ix = 0; ix <= rSegs; ix++) {
        const u = ix / rSegs;
        const theta = u * Math.PI * 2;
        const p = evalPitangaSurface(u, v);
        cPos.push(p.x + Math.cos(theta) * thick, p.y, p.z + Math.sin(theta) * thick);
        cCol.push(edge, edge, edge);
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
    collarGeom.setAttribute('color', new THREE.Float32BufferAttribute(cCol, 3));
    collarGeom.setIndex(cIdx);
    collarGeom.computeVertexNormals();

    const rig = new THREE.Group();
    const squash = new THREE.Group();
    rig.add(squash);
    scene.add(rig);

    const bodyMat = new THREE.MeshMatcapMaterial({ matcap: creamMatCap, vertexColors: true });
    const collarMat = new THREE.MeshMatcapMaterial({ matcap: collarMatCap, vertexColors: true });
    collarMatRef.current = collarMat;
    squash.add(new THREE.Mesh(bodyGeom, bodyMat), new THREE.Mesh(collarGeom, collarMat));

    const face = new THREE.Group();
    face.position.set(0, -0.06, 0.99);
    squash.add(face);
    const normalEyes = new THREE.Group();
    const happyEyes = new THREE.Group();
    const sleepEyes = new THREE.Group();
    face.add(normalEyes, happyEyes, sleepEyes);

    const eyeMat = new THREE.MeshMatcapMaterial({ matcap: eyeMatCap });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x261b17 });
    const arcGeom = new THREE.TorusGeometry(0.1, 0.025, 8, 18, Math.PI * 0.84);

    [-0.26, 0.26].forEach((x) => {
      const g = new THREE.Group();
      g.position.set(x, 0.02, -0.015);
      g.rotation.set(-0.06, x > 0 ? 0.24 : -0.24, 0);
      const wrap = new THREE.Group();
      wrap.scale.set(1, 1, 0.56);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.11, 16), eyeMat);
      const tCap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 10), eyeMat);
      tCap.position.y = 0.055;
      const bCap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 10), eyeMat);
      bCap.position.y = -0.055;
      wrap.add(cyl, tCap, bCap);
      const big = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), whiteMat);
      big.scale.set(0.85, 1.15, 0.45);
      big.position.set(-0.028, 0.048, 0.048);
      const small = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), whiteMat);
      small.position.set(0.026, -0.038, 0.048);
      g.add(wrap, big, small);
      normalEyes.add(g);

      const happy = new THREE.Mesh(arcGeom, darkMat);
      happy.position.set(x, -0.02, 0.01);
      happy.rotation.set(0, x > 0 ? 0.24 : -0.24, Math.PI * 0.08);
      happyEyes.add(happy);

      const sleep = new THREE.Mesh(arcGeom, darkMat);
      sleep.position.set(x, 0.03, 0.01);
      sleep.rotation.set(0, x > 0 ? 0.24 : -0.24, Math.PI + Math.PI * 0.08);
      sleepEyes.add(sleep);
    });

    const mouthSmile = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.017, 8, 16, Math.PI * 0.78), darkMat);
    mouthSmile.position.set(0, -0.055, 0.018);
    mouthSmile.rotation.z = Math.PI + Math.PI * 0.11;
    const mouthHappy = new THREE.Mesh(new THREE.CircleGeometry(0.075, 16, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: 0x3b1e1a }));
    mouthHappy.position.set(0, -0.078, 0.018);
    const mouthO = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.014, 8, 14), darkMat);
    mouthO.position.set(0, -0.085, 0.018);
    face.add(mouthSmile, mouthHappy, mouthO);

    const spring = { y: 0, vy: 0, sy: 1, sx: 1 };
    const syncState = (s: PitangaState) => {
      normalEyes.visible = s !== 'celebrating' && s !== 'sleeping';
      happyEyes.visible = s === 'celebrating';
      sleepEyes.visible = s === 'sleeping';
      mouthSmile.visible = s === 'idle' || s === 'curious';
      mouthHappy.visible = s === 'celebrating';
      mouthO.visible = s === 'thinking' || s === 'alert';
      if (s === 'celebrating') spring.vy = 5.6;
      if (s === 'alert') spring.vy = 4.0;
    };
    faceApiRef.current = { setState: syncState };
    syncState(stateRef.current);

    let px = 0;
    const onMove = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let isVisible = true;
    const io = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    io.observe(el);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = performance.now();
    let blink = 2.8;
    let blinkAmt = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || !isVisible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now * 0.001;
      const s = stateRef.current;

      const targetY = s === 'sleeping' ? -0.14 : Math.sin(t * 2.4) * 0.05;
      spring.vy += ((targetY - spring.y) * 135 - spring.vy * 11.5) * dt;
      spring.y += spring.vy * dt;

      const targetSy = 1 + (reducedMotion ? 0 : Math.sin(t * 2.7) * 0.026) + Math.max(-0.2, Math.min(0.24, spring.vy * 0.038));
      spring.sy += (targetSy - spring.sy) * Math.min(1, dt * 14);
      spring.sx = 1 / Math.sqrt(Math.max(0.7, spring.sy));
      squash.scale.set(spring.sx, spring.sy, spring.sx);

      rig.position.y = Math.max(-0.18, spring.y);
      rig.rotation.y += ((s === 'sleeping' ? 0 : px * 0.25) - rig.rotation.y) * Math.min(1, dt * 8);
      rig.rotation.z += ((s === 'thinking' ? Math.sin(t * 4.5) * 0.12 : -px * 0.09) - rig.rotation.z) * Math.min(1, dt * 8);

      if (normalEyes.visible && !reducedMotion) {
        blink -= dt;
        if (blink <= 0) {
          blinkAmt = 1;
          blink = 2.6 + Math.random() * 2.4;
        }
        if (blinkAmt > 0) {
          blinkAmt = Math.max(0, blinkAmt - dt * 9.5);
          normalEyes.scale.y = Math.max(0.08, 1 - Math.sin(blinkAmt * Math.PI) * 0.92);
        } else {
          normalEyes.scale.y = 1;
        }
      }

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      renderer.dispose();
      bodyGeom.dispose();
      collarGeom.dispose();
      bodyMat.dispose();
      collarMat.dispose();
      creamMatCap.dispose();
      collarMatCap.dispose();
      eyeMatCap.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
    };
  }, [size]);

  if (webglFailed) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Assistente Pitanga"
        style={{ width: size, height: size }}
        className={`rounded-full bg-[#FFF7EC] border border-[#E7BFA6] shadow-md flex items-center justify-center ${className}`}
      >
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          <path d="M32 8 C42 16 52 28 50 44 C48 54 16 54 14 44 C12 28 24 18 32 8 Z" fill="#FFF7EC" stroke="#E7BFA6" strokeWidth="2" />
          <path d="M15 41 Q32 45 49 41 L48 47 Q32 51 16 47 Z" fill={collarColor} />
          <circle cx="25" cy="33" r="3.5" fill="#1B1513" />
          <circle cx="39" cy="33" r="3.5" fill="#1B1513" />
          <circle cx="24" cy="31.5" r="1.2" fill="#FFF" />
          <circle cx="38" cy="31.5" r="1.2" fill="#FFF" />
          <path d="M29 37 Q32 40 35 37" fill="none" stroke="#1B1513" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label="Assistente Pitanga"
      style={{ width: size, height: size }}
      className={`cursor-pointer select-none ${className}`}
    />
  );
}
