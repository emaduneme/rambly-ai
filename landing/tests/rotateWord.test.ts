import { describe, expect, it } from 'vitest';
import { HOLD_MS, nextIndex } from '../src/rotateWord';

describe('headline word', () => {
  it('moves to the next word and wraps back to the first', () => {
    expect(nextIndex(2, 0)).toBe(1);
    expect(nextIndex(2, 1)).toBe(0);
  });

  it('holds each word for 5 seconds', () => {
    expect(HOLD_MS).toBe(5000);
  });
});
