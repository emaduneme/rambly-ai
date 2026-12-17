import { describe, expect, it } from 'vitest';
import { actProgress, stepAt } from '../src/phone';

describe('turning phone', () => {
  it('is 0 before the section reaches the top and 1 once it has scrolled through', () => {
    expect(actProgress(200, 3000, 1000)).toBe(0);
    expect(actProgress(0, 3000, 1000)).toBe(0);
    expect(actProgress(-1000, 3000, 1000)).toBe(0.5);
    expect(actProgress(-2000, 3000, 1000)).toBe(1);
    expect(actProgress(-5000, 3000, 1000)).toBe(1);
  });

  it('never divides by zero when the section is no taller than the screen', () => {
    expect(actProgress(-10, 800, 1000)).toBe(1);
  });

  it('shows each of the three steps for a third of the scroll', () => {
    expect(stepAt(0, 3)).toBe(0);
    expect(stepAt(0.32, 3)).toBe(0);
    expect(stepAt(0.34, 3)).toBe(1);
    expect(stepAt(0.67, 3)).toBe(2);
    expect(stepAt(1, 3)).toBe(2);
  });
});
