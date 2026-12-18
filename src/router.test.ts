import { describe, expect, it } from 'vitest';
import { href, parseHash } from './router';

describe('router', () => {
  it('opens the Home tab when the app starts with no link', () => {
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#/')).toEqual({ name: 'home' });
    expect(href({ name: 'home' })).toBe('#/home');
  });

  it('still opens the pipeline board from #/board', () => {
    expect(parseHash('#/board')).toEqual({ name: 'board' });
  });

  it('opens the tier guide from #/tiers', () => {
    expect(parseHash('#/tiers')).toEqual({ name: 'tiers' });
    expect(href({ name: 'tiers' })).toBe('#/tiers');
  });

  it('falls back to Home for unknown paths', () => {
    expect(parseHash('#/nowhere')).toEqual({ name: 'home' });
  });
});
