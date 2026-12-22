import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { PitangaState } from './Pitanga3D';

interface PitangaSvgFallbackProps {
  size?: number;
  collarColor?: string;
  state?: PitangaState;
  className?: string;
  onClick?: () => void;
}

export function PitangaSvgFallback({
  size = 88,
  collarColor = '#C63B19',
  state = 'idle',
  className = '',
  onClick,
}: PitangaSvgFallbackProps) {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label="Assistente Pitanga"
      data-testid="pitanga-svg-fallback"
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center select-none ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="pitangaCream" cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FFFDF8" />
            <stop offset="68%" stopColor="#F6ECDC" />
            <stop offset="100%" stopColor="#E4D4BE" />
          </radialGradient>
        </defs>
        {/* Subtle contact shadow */}
        <ellipse cx="50" cy="88" rx="22" ry="5" fill="#1F1714" fillOpacity="0.14" />
        {/* Warm cream meringue swirl silhouette */}
        <path
          d="M52 14C59 19 64 27 61 34C69 39 75 50 75 63C75 76 64 84 50 84C36 84 25 76 25 63C25 49 32 38 41 31C46 26 48 19 52 14Z"
          fill="url(#pitangaCream)"
          stroke="#D7C4AC"
          strokeWidth="1.5"
        />
        {/* Subtle scalloped vertical highlight */}
        <path
          d="M44 34C38 44 35 55 36 68"
          stroke="#FFFFFF"
          strokeOpacity="0.65"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Signature collar band */}
        <path
          d="M27 67C34 71.5 42 73 50 73C58 73 66 71.5 73 67L71.5 74.5C65 78.5 57.5 80 50 80C42.5 80 35 78.5 28.5 74.5L27 67Z"
          fill={collarColor}
        />
        {/* Eyes by state */}
        {state === 'celebrating' ? (
          <>
            <path
              d="M37 58C38.5 54 43 54 44.5 58"
              stroke="#151110"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M55.5 58C57 54 61.5 54 63 58"
              stroke="#151110"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </>
        ) : state === 'sleeping' ? (
          <>
            <path
              d="M37 56C38.5 59.5 43 59.5 44.5 56"
              stroke="#151110"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M55.5 56C57 59.5 61.5 59.5 63 56"
              stroke="#151110"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <rect x="38" y="51" width="5.5" height="10" rx="2.75" fill="#151110" />
            <circle cx="39.8" cy="54" r="1.1" fill="#FFFFFF" />
            <rect x="56.5" y="51" width="5.5" height="10" rx="2.75" fill="#151110" />
            <circle cx="58.3" cy="54" r="1.1" fill="#FFFFFF" />
          </>
        )}
      </svg>
    </div>
  );
}

interface PitangaErrorBoundaryProps {
  children: ReactNode;
  size?: number;
  collarColor?: string;
  state?: PitangaState;
  className?: string;
}

interface PitangaErrorBoundaryState {
  hasError: boolean;
}

export class PitangaErrorBoundary extends Component<
  PitangaErrorBoundaryProps,
  PitangaErrorBoundaryState
> {
  state: PitangaErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): PitangaErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Gracefully fall back to the lightweight SVG mascot without crashing the page
  }

  render() {
    if (this.state.hasError) {
      return (
        <PitangaSvgFallback
          size={this.props.size}
          collarColor={this.props.collarColor}
          state={this.props.state}
          className={this.props.className}
        />
      );
    }
    return this.props.children;
  }
}
