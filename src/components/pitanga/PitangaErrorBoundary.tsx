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
  collarColor = '#E24A24',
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
          <radialGradient id="pitangaWool" cx="40%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FCFBF8" />
            <stop offset="68%" stopColor="#F2EDE4" />
            <stop offset="100%" stopColor="#DDD5C8" />
          </radialGradient>
        </defs>
        {/* Grounded soft studio contact shadow */}
        <ellipse cx="50" cy="89" rx="23" ry="5" fill="#1F1714" fillOpacity="0.16" />
        {/* Chubby scalloped warm-ivory wool silhouette curling gracefully right */}
        <path
          d="M67 14C56 17 47 24 41 32C30 37 21 48 21 63C21 77 33 86 50 86C67 86 79 77 79 63C79 51 72 41 64 35C69 28 74 19 67 14Z"
          fill="url(#pitangaWool)"
          stroke="#CFC7BA"
          strokeWidth="1.4"
        />
        {/* Subtle scalloped side highlight */}
        <path
          d="M36 42C30 50 28 58 29 66"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Thick plush vermilion-coral collar band with visible ivory base underneath */}
        <path
          d="M22.5 64.5C31.5 69.5 40.5 71.5 50 71.5C59.5 71.5 68.5 69.5 77.5 64.5L75.8 74.2C67.2 79 58.6 81 50 81C41.4 81 32.8 79 24.2 74.2L22.5 64.5Z"
          fill={collarColor}
        />
        {/* Iconic minimalist eyes (no mouth) */}
        {state === 'celebrating' ? (
          <>
            <path
              d="M36.5 56C38.2 51.2 43.2 51.2 44.8 56"
              stroke="#14100E"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M55.2 56C56.8 51.2 61.8 51.2 63.5 56"
              stroke="#14100E"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        ) : state === 'sleeping' ? (
          <>
            <path
              d="M36.5 54C38.2 58.2 43.2 58.2 44.8 54"
              stroke="#14100E"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M55.2 54C56.8 58.2 61.8 58.2 63.5 54"
              stroke="#14100E"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <rect x="37" y="47.5" width="6.4" height="13.5" rx="3.2" fill="#0D0A09" />
            <rect x="38.6" y="50.5" width="1.6" height="6.2" rx="0.8" fill="#FFFFFF" />
            <rect x="56.6" y="47.5" width="6.4" height="13.5" rx="3.2" fill="#0D0A09" />
            <rect x="58.2" y="50.5" width="1.6" height="6.2" rx="0.8" fill="#FFFFFF" />
          </>
        )}
      </svg>
    </div>
  );
}

interface PitangaErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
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
    // Gracefully fall back to the lightweight mascot without crashing the page
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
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
