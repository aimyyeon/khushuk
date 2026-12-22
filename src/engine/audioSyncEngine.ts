import type { WordToken } from '../types/domain.js';

export interface AudioSyncCoverage {
  totalTokens: number;
  syncedTokens: number;
  coveragePercent: number;
  isWordSyncAvailable: boolean;
}

export function isTokenAudioSynced(token: WordToken): boolean {
  return (
    token.audioStartMs !== undefined &&
    token.audioEndMs !== undefined &&
    token.audioEndMs > token.audioStartMs
  );
}

export function computeAudioSyncCoverage(tokens: ReadonlyArray<WordToken>): AudioSyncCoverage {
  const totalTokens = tokens.length;
  if (totalTokens === 0) {
    return {
      totalTokens: 0,
      syncedTokens: 0,
      coveragePercent: 0,
      isWordSyncAvailable: false,
    };
  }

  const syncedTokens = tokens.filter(isTokenAudioSynced).length;
  const coveragePercent = Math.round((syncedTokens / totalTokens) * 100);

  return {
    totalTokens,
    syncedTokens,
    coveragePercent,
    isWordSyncAvailable: syncedTokens > 0,
  };
}

/**
 * Returns the 1-based WordToken.position active at currentTimeMs, or null if
 * playback time does not fall within any timestamped token interval.
 */
export function findActiveTokenPositionAtMs(
  tokens: ReadonlyArray<WordToken>,
  currentTimeMs: number
): number | null {
  if (!Number.isFinite(currentTimeMs) || currentTimeMs < 0) {
    return null;
  }

  for (const token of tokens) {
    if (!isTokenAudioSynced(token)) {
      continue;
    }
    if (currentTimeMs >= token.audioStartMs! && currentTimeMs < token.audioEndMs!) {
      return token.position;
    }
  }
  return null;
}

/**
 * Converts a token's millisecond audioStartMs into HTMLMediaElement seconds for seeking.
 */
export function getTokenSeekSeconds(token: WordToken): number | null {
  if (!isTokenAudioSynced(token)) {
    return null;
  }
  return Number((token.audioStartMs! / 1000).toFixed(3));
}
