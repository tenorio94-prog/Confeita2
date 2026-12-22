'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type PitangaState = 'idle' | 'curious' | 'thinking' | 'celebrating' | 'alert' | 'sleeping';

interface Pitanga3DProps {
  state?: PitangaState;
  collarColor?: string;
  size?: number;
  className?: string;
  onClick?: () => void;
}

function evalPitangaSurface(u: number, v: number) {
  const theta = u * Math.PI * 2;
  const tipCurl = Math.pow(Math.max(0, (v - 0.74) / 0.26), 2.1);
  const y = -0.86 + v * 1.98 - tipCurl * 0.2;
  let baseR: number;
  if (v < 0.16) {
    baseR = Math.pow(Math.sin((v / 0.16) * Math.PI * 0.5), 0.56) * 0.82;
  } else if (v < 0.38) {
    baseR = 0.82 + 0.08 * Math.sin(((v - 0.16) / 0.22) * Math.PI * 0.5);
  } else if (v < 0.86) {
    const t = (v - 0.38) / 0.48;
    baseR = 0.9 * Math.pow(1 - t * 0.8, 1.04) * (1 + 0.14 * Math.sin(t * Math.PI));
  } else {
    baseR = 0.195 * Math.cos(((v - 0.86) / 0.14) * Math.PI * 0.5);
  }
  const bendT = Math.max(0, (v - 0.38) / 0.62);
  const bendX = Math.pow(bendT, 1.72) * 0.64;
  const bendZ = -Math.pow(bendT, 1.9) * 0.08;
  const twist = v * 1.48;
  const aboveCollar = v < 0.25 ? 0 : Math.sin(Math.min(1, (v - 0.25) / 0.22) * Math.PI * 0.5);
  const fluteEnv = Math.sin(Math.PI * Math.pow(v, 0.85)) * aboveCollar;
  const frontDist = Math.abs(Math.atan2(Math.sin(theta - Math.PI * 0.5), Math.cos(theta - Math.PI * 0.5)));
  const frontZone = Math.exp(-Math.pow(frontDist / 0.68, 2)) * Math.exp(-Math.pow((v - 0.42) / 0.15, 2));
  const rawCos = Math.cos(6 * (theta - twist));
  const fluteWave = Math.pow((rawCos + 1) * 0.5, 0.68) * 2 - 1;
  const r = Math.max(0.0004, baseR * (1 + 0.155 * fluteEnv * (1 - 0.52 * frontZone) * fluteWave));
  return { x: bendX + Math.cos(theta) * r, y, z: bendZ + Math.sin(theta) * r, fluteWave, fluteEnv };
}

function addVelvetSheen(material: THREE.Material, rimHex: string, strength: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(rimHex) };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRimStrength;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `float vFresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.4);
       gl_FragColor.rgb += uRimColor * vFresnel * uRimStrength;
       #include <dithering_fragment>`
    );
  };
}

export function Pitanga3D({
  state = 'idle',
  collarColor = '#C63B19',
  size = 88,
  className = '',
  onClick,
}: Pitanga3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<PitangaState>(state);
  const collarMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const eyesApiRef = useRef<{ setState: (s: PitangaState) => void } | null>(null);

  useEffect(() => {
    stateRef.current = state;
    eyesApiRef.current?.setState(state);
  }, [state]);

  useEffect(() => {
    collarMatRef.current?.color.set(collarColor);
  }, [collarColor]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(size, size);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    camera.position.set(0, 0.18, 4.95);

    scene.add(new THREE.HemisphereLight(0xfff7ec, 0xb49b84, 0.62));
    const key = new THREE.DirectionalLight(0xfff3e2, 1.05);
    key.position.set(3.2, 3.6, 3.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffe2c6, 0.72);
    rim.position.set(-3.2, 2.4, -2.6);
    scene.add(rim);

    // Textura procedural de feltro (128x128 em memória)
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 128;
    texCanvas.height = 128;
    const ctx = texCanvas.getContext('2d');
    if (ctx) {
      const img = ctx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) {
        const n = 224 + Math.floor((Math.random() - 0.5) * 44);
        img.data[i] = Math.min(255, n + 4);
        img.data[i + 1] = Math.min(255, n);
        img.data[i + 2] = Math.max(0, n - 8);
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    const feltTex = new THREE.CanvasTexture(texCanvas);
    feltTex.wrapS = feltTex.wrapT = THREE.RepeatWrapping;
    feltTex.repeat.set(5, 5);

    // Corpo com oclusão de ambiente assada nos gomos, faixa e olhos
    const rSegs = 44;
    const hSegs = 36;
    const pos: number[] = [];
    const uv: number[] = [];
    const colArr: number[] = [];
    const idx: number[] = [];
    const cTmp = new THREE.Color();
    for (let iy = 0; iy <= hSegs; iy++) {
      const v = iy / hSegs;
      for (let ix = 0; ix <= rSegs; ix++) {
        const u = ix / rSegs;
        const p = evalPitangaSurface(u, v);
        pos.push(p.x, p.y, p.z);
        uv.push(u * 2.5, v * 2.5);
        const valleyAO = 1 - Math.max(0, -p.fluteWave) * 0.16 * p.fluteEnv;
        const baseAO = v < 0.16 ? 0.8 + (v / 0.16) * 0.2 : 1;
        const topSeamAO = 1 - 0.15 * Math.exp(-Math.pow((v - 0.295) / 0.022, 2));
        const botSeamAO = 1 - 0.14 * Math.exp(-Math.pow((v - 0.135) / 0.022, 2));
        const dL = Math.hypot(p.x + 0.265, p.y + 0.1, p.z - 0.88);
        const dR = Math.hypot(p.x - 0.265, p.y + 0.1, p.z - 0.88);
        const eyeAO = 1 - 0.14 * (Math.exp(-Math.pow(dL / 0.16, 2)) + Math.exp(-Math.pow(dR / 0.16, 2)));
        const ao = valleyAO * baseAO * topSeamAO * botSeamAO * eyeAO;
        cTmp.setRGB(0.955 * ao, 0.922 * ao, 0.862 * ao);
        colArr.push(cTmp.r, cTmp.g, cTmp.b);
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
    bodyGeom.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    bodyGeom.setIndex(idx);
    bodyGeom.computeVertexNormals();

    // Faixa coral-terracota ajustada ao contorno do corpo
    const cPos: number[] = [];
    const cUv: number[] = [];
    const cCol: number[] = [];
    const cIdx: number[] = [];
    const cH = 10;
    for (let iy = 0; iy <= cH; iy++) {
      const tv = iy / cH;
      const v = 0.145 + tv * 0.14;
      const thick = 0.004 + Math.pow(Math.sin(tv * Math.PI), 0.65) * 0.024;
      const edgeShade = 0.84 + 0.16 * Math.pow(Math.sin(tv * Math.PI), 0.5);
      for (let ix = 0; ix <= rSegs; ix++) {
        const u = ix / rSegs;
        const theta = u * Math.PI * 2;
        const p = evalPitangaSurface(u, v);
        cPos.push(p.x + Math.cos(theta) * thick, p.y, p.z + Math.sin(theta) * thick);
        cUv.push(u * 3, tv);
        cCol.push(edgeShade, edgeShade, edgeShade);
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

    const rig = new THREE.Group();
    const squash = new THREE.Group();
    rig.add(squash);
    scene.add(rig);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: feltTex,
      bumpMap: feltTex,
      bumpScale: 0.018,
      roughness: 0.94,
      clearcoat: 0,
    });
    addVelvetSheen(bodyMat, '#FFF8EE', 0.24);
    squash.add(new THREE.Mesh(bodyGeom, bodyMat));

    const collarMat = new THREE.MeshStandardMaterial({
      color: collarColor,
      vertexColors: true,
      bumpMap: feltTex,
      bumpScale: 0.016,
      roughness: 0.88,
    });
    addVelvetSheen(collarMat, '#FF9E7A', 0.16);
    collarMatRef.current = collarMat;
    squash.add(new THREE.Mesh(collarGeom, collarMat));

    // Olhos cápsula brilhantes + arcos feliz (^ ^) + dormindo (u u)
    const eyes = new THREE.Group();
    eyes.position.set(0, -0.1, 0.89);
    squash.add(eyes);
    const normalEyes = new THREE.Group();
    const happyEyes = new THREE.Group();
    const sleepEyes = new THREE.Group();
    eyes.add(normalEyes, happyEyes, sleepEyes);

    const eyeBlack = new THREE.MeshPhysicalMaterial({ color: 0x070606, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.03 });
    const specMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const arcGeom = new THREE.TorusGeometry(0.098, 0.022, 8, 18, Math.PI * 0.84);
    const arcMat = new THREE.MeshStandardMaterial({ color: 0x151110, roughness: 0.25 });

    [-0.265, 0.265].forEach((x) => {
      const g = new THREE.Group();
      g.position.set(x, 0, -0.02);
      g.rotation.set(-0.08, x > 0 ? 0.25 : -0.25, 0);
      const wrap = new THREE.Group();
      wrap.scale.set(1, 1, 0.58);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.155, 16), eyeBlack);
      const tCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 10), eyeBlack);
      tCap.position.y = 0.0775;
      const bCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 10), eyeBlack);
      bCap.position.y = -0.0775;
      wrap.add(cyl, tCap, bCap);
      const spec = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.095, 8), specMat);
      spec.position.set(-0.024, 0.024, 0.043);
      g.add(wrap, spec);
      normalEyes.add(g);

      const happy = new THREE.Mesh(arcGeom, arcMat);
      happy.position.set(x, -0.03, 0.01);
      happy.rotation.set(0, x > 0 ? 0.25 : -0.25, Math.PI * 0.08);
      happyEyes.add(happy);

      const sleep = new THREE.Mesh(arcGeom, arcMat);
      sleep.position.set(x, 0.02, 0.01);
      sleep.rotation.set(0, x > 0 ? 0.25 : -0.25, Math.PI + Math.PI * 0.08);
      sleepEyes.add(sleep);
    });

    const spring = { y: 0, vy: 0, sy: 1, sx: 1 };
    const syncState = (s: PitangaState) => {
      normalEyes.visible = s !== 'celebrating' && s !== 'sleeping';
      happyEyes.visible = s === 'celebrating';
      sleepEyes.visible = s === 'sleeping';
      if (s === 'celebrating') spring.vy = 5.4;
      if (s === 'alert') spring.vy = 3.8;
    };
    eyesApiRef.current = { setState: syncState };
    syncState(stateRef.current);

    let px = 0;
    let py = 0;
    const onMove = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth) * 2 - 1;
      py = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let isVisible = true;
    const io = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    io.observe(el);

    let raf = 0;
    let last = performance.now();
    let blink = 3;
    let blinkAmt = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || !isVisible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now * 0.001;
      const s = stateRef.current;

      const targetY = s === 'sleeping' ? -0.14 : Math.sin(t * 2.4) * 0.045;
      spring.vy += ((targetY - spring.y) * 130 - spring.vy * 12) * dt;
      spring.y += spring.vy * dt;

      const targetSy =
        1 +
        (reducedMotion ? 0 : Math.sin(t * 2.6) * 0.024) +
        Math.max(-0.18, Math.min(0.22, spring.vy * 0.035)) +
        (s === 'sleeping' ? -0.09 : 0);
      spring.sy += (targetSy - spring.sy) * Math.min(1, dt * 14);
      spring.sx = 1 / Math.sqrt(Math.max(0.74, spring.sy));
      squash.scale.set(spring.sx, spring.sy, spring.sx);

      rig.position.y = Math.max(-0.18, spring.y);
      rig.rotation.y += ((s === 'sleeping' ? 0 : px * 0.25) - rig.rotation.y) * Math.min(1, dt * 8);
      rig.rotation.x += ((s === 'sleeping' ? 0.14 : -py * 0.1) - rig.rotation.x) * Math.min(1, dt * 8);
      rig.rotation.z += ((s === 'thinking' ? Math.sin(t * 4.5) * 0.11 : -px * 0.08) - rig.rotation.z) * Math.min(1, dt * 8);

      if (normalEyes.visible && !reducedMotion) {
        blink -= dt;
        if (blink <= 0) {
          blinkAmt = 1;
          blink = 2.8 + Math.random() * 2.4;
        }
        if (blinkAmt > 0) {
          blinkAmt = Math.max(0, blinkAmt - dt * 9);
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
      feltTex.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
    };
  }, [size]);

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
