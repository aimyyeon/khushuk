import { describe, expect, it } from 'vitest';
import {
  computeAudioSyncCoverage,
  findActiveTokenPositionAtMs,
  getTokenSeekSeconds,
  isTokenAudioSynced,
} from '../src/engine/audioSyncEngine.js';
import type { WordToken } from '../src/types/domain.js';

const TOKENS: WordToken[] = [
  {
    position: 1,
    arabic: '[T1]',
    literalBM: 'L1',
    literalEN: 'L1',
    contextualBM: 'C1',
    contextualEN: 'C1',
    audioStartMs: 0,
    audioEndMs: 500,
  },
  {
    position: 2,
    arabic: '[T2]',
    literalBM: 'L2',
    literalEN: 'L2',
    contextualBM: 'C2',
    contextualEN: 'C2',
    audioStartMs: 500,
    audioEndMs: 1250,
  },
  {
    position: 3,
    arabic: '[T3]',
    literalBM: 'L3',
    literalEN: 'L3',
    contextualBM: 'C3',
    contextualEN: 'C3',
  },
];

describe('Phase 3 Word-Level Audio Synchronization Engine', () => {
  it('computes sync coverage accurately including empty token arrays', () => {
    expect(computeAudioSyncCoverage([])).toEqual({
      totalTokens: 0,
      syncedTokens: 0,
      coveragePercent: 0,
      isWordSyncAvailable: false,
    });

    expect(computeAudioSyncCoverage(TOKENS)).toEqual({
      totalTokens: 3,
      syncedTokens: 2,
      coveragePercent: 67,
      isWordSyncAvailable: true,
    });
  });

  it('matches active token position across millisecond boundaries and rejects invalid times', () => {
    expect(isTokenAudioSynced(TOKENS[0]!)).toBe(true);
    expect(isTokenAudioSynced(TOKENS[2]!)).toBe(false);

    expect(findActiveTokenPositionAtMs(TOKENS, 0)).toBe(1);
    expect(findActiveTokenPositionAtMs(TOKENS, 499)).toBe(1);
    expect(findActiveTokenPositionAtMs(TOKENS, 500)).toBe(2);
    expect(findActiveTokenPositionAtMs(TOKENS, 1249)).toBe(2);
    expect(findActiveTokenPositionAtMs(TOKENS, 1250)).toBeNull();
    expect(findActiveTokenPositionAtMs(TOKENS, -10)).toBeNull();
    expect(findActiveTokenPositionAtMs(TOKENS, Number.NaN)).toBeNull();
  });

  it('computes seek seconds for synced tokens and null for unsynced tokens', () => {
    expect(getTokenSeekSeconds(TOKENS[0]!)).toBe(0);
    expect(getTokenSeekSeconds(TOKENS[1]!)).toBe(0.5);
    expect(getTokenSeekSeconds(TOKENS[2]!)).toBeNull();
  });
});
