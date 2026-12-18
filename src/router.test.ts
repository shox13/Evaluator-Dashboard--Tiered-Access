import { describe, expect, it } from 'vitest';
import { href, parseHash } from './router';

describe('router', () => {
  it('opens the tier guide from #/tiers', () => {
    expect(parseHash('#/tiers')).toEqual({ name: 'tiers' });
    expect(href({ name: 'tiers' })).toBe('#/tiers');
  });

  it('falls back to the board for unknown paths', () => {
    expect(parseHash('#/nowhere')).toEqual({ name: 'board' });
  });
});
