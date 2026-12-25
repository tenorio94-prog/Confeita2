export type PitangaPresencePhase = 'idle' | 'thinking' | 'responding';

export const PITANGA_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 28,
  mass: 0.88,
};

export interface PresencePhaseInput {
  isThinking: boolean;
  isStreaming: boolean;
}

/**
 * Resolves Pitanga's 3 core visual presence phases:
 * - idle: calm breathing in rest state
 * - thinking: organic pulse while preparing a reply
 * - responding: fluid cadence while streaming response tokens
 */
export function resolvePresencePhase(
  input: PresencePhaseInput
): PitangaPresencePhase {
  if (input.isThinking) return 'thinking';
  if (input.isStreaming) return 'responding';
  return 'idle';
}

export interface StickToBottomMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  thresholdPx?: number;
}

/**
 * Determines whether the message feed should stay auto-pinned to the bottom.
 * Returns true when content does not overflow or the user is within `thresholdPx`
 * of the bottom edge; returns false when the user manually scrolled up to read.
 */
export function shouldStickToBottom({
  scrollTop,
  scrollHeight,
  clientHeight,
  thresholdPx = 48,
}: StickToBottomMetrics): boolean {
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  if (maxScroll === 0) return true;
  const distanceFromBottom = maxScroll - Math.max(0, scrollTop);
  return distanceFromBottom <= Math.max(0, thresholdPx);
}

/**
 * Splits response prose into natural 2-word readable streaming units while
 * preserving exact whitespace and line breaks so layout never jumps.
 */
export function tokenizeStreamUnits(text: string): string[] {
  if (!text) return [];
  const rawTokens = text.match(/(\n+|\S+\s*)/g);
  if (!rawTokens) return [text];

  const units: string[] = [];
  let buffer = '';
  let wordsInBuffer = 0;

  for (const token of rawTokens) {
    if (token.startsWith('\n')) {
      if (buffer) {
        units.push(buffer);
        buffer = '';
        wordsInBuffer = 0;
      }
      units.push(token);
      continue;
    }

    buffer += token;
    wordsInBuffer += 1;

    const endsSentence = /[.!?:;]\s*$/.test(token);
    if (wordsInBuffer >= 2 || endsSentence) {
      units.push(buffer);
      buffer = '';
      wordsInBuffer = 0;
    }
  }

  if (buffer) {
    units.push(buffer);
  }

  return units;
}
