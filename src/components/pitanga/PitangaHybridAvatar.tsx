import { lazy, Suspense, useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import type { PitangaPresencePhase } from '../../utils/pitangaUi';
import type { PitangaState } from './Pitanga3D';
import { PitangaErrorBoundary } from './PitangaErrorBoundary';
import { PitangaPresenceAvatar } from './PitangaPresenceAvatar';

const LazyPitanga3D = lazy(() =>
  import('./Pitanga3D').then((m) => ({ default: m.Pitanga3D }))
);

let cachedHardwareWebGL: boolean | null = null;

/**
 * Probes WebGL hardware support once without retaining a live context.
 * Returns false on software renderers (SwiftShader, llvmpipe, etc.) or missing WebGL
 * so the hybrid avatar falls back immediately to the crisp 2D PitangaPresenceAvatar.
 */
function hasHardwareWebGL(): boolean {
  if (cachedHardwareWebGL !== null) return cachedHardwareWebGL;
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedHardwareWebGL = false;
      return false;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererName = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererName
    );
    cachedHardwareWebGL = !isSoftware;
    return cachedHardwareWebGL;
  } catch {
    cachedHardwareWebGL = false;
    return false;
  }
}

interface PitangaHybridAvatarProps {
  phase: PitangaPresencePhase;
  expression?: PitangaState;
  collarColor?: string;
  size?: number;
  hovered?: boolean;
  className?: string;
}

/**
 * Hybrid Pitanga avatar for expanded desktop surfaces (header & onboarding):
 * - Lazily mounts the sculpted Three.js Pitanga3D when on desktop (`md:`),
 *   hardware WebGL is available, and reduced motion is off.
 * - Seamlessly renders the expressive 2D PitangaPresenceAvatar on mobile,
 *   reduced motion, software WebGL, or while loading / on WebGL fallback.
 */
export function PitangaHybridAvatar({
  phase,
  expression = 'idle',
  collarColor = '#E24A24',
  size = 48,
  hovered = false,
  className = '',
}: PitangaHybridAvatarProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(min-width: 768px)').matches;
  });
  const [hardwareGl, setHardwareGl] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!isDesktop || prefersReducedMotion) return;
    setHardwareGl(hasHardwareWebGL());
  }, [isDesktop, prefersReducedMotion]);

  const effectiveState: PitangaState =
    phase === 'thinking' ? 'thinking' : expression;

  const fallback2D = (
    <PitangaPresenceAvatar
      phase={phase}
      expression={expression}
      collarColor={collarColor}
      size={size}
      className={className}
    />
  );

  if (!isDesktop || prefersReducedMotion || !hardwareGl) {
    return fallback2D;
  }

  return (
    <span
      data-testid="pitanga-hybrid-3d-shell"
      data-presence-phase={phase}
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none bg-[radial-gradient(circle_at_44%_34%,#FFFEFC_0%,#F2EAE0_100%)] border border-[#1F1714]/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)] overflow-hidden ${className}`}
    >
      <PitangaErrorBoundary fallback={fallback2D}>
        <Suspense fallback={fallback2D}>
          <LazyPitanga3D
            state={effectiveState}
            collarColor={collarColor}
            size={size}
            hovered={hovered}
          />
        </Suspense>
      </PitangaErrorBoundary>
    </span>
  );
}
