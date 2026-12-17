import { describe, expect, it } from 'vitest';
import { updateEvaluator } from './actions';
import { ipError, isDocumentationIp, isValidIp } from './validation';
import { NOW, evaluatorOf, fixture, mustFail } from '../test/fixtures';

describe('IP address validation (accessIp)', () => {
  it.each([
    '192.0.2.1',
    '198.51.100.255',
    '0.0.0.0',
    '2001:db8::1',
    '2001:0db8:0000:0000:0000:0000:0000:0001',
    '::1',
    '::',
    'fe80::',
    '::ffff:192.0.2.10',
    '2001:db8:1:2:3:4:5:6',
  ])('accepts %s', (ip) => {
    expect(isValidIp(ip)).toBe(true);
  });

  it.each([
    '',
    '256.1.1.1',
    '192.0.2',
    '192.0.2.1.5',
    '192.0.2.01',
    '192.0.2.-1',
    'abc',
    '2001:db8:::1',
    '2001:db8::1::2',
    '1:2:3:4:5:6:7:8:9',
    '1:2:3:4:5:6:7',
    '2001:db8::g',
    '12345::1',
    '::ffff:999.0.2.10',
    ' 192.0.2.1x',
  ])('rejects %j', (ip) => {
    expect(isValidIp(ip)).toBe(false);
  });

  it('allows an empty value (not yet known) but rejects invalid input', () => {
    expect(ipError('')).toBeNull();
    expect(ipError('300.1.1.1')).toMatch(/not a valid IPv4 or IPv6 address/);
  });

  it('rejects saving an evaluator with an invalid IP and keeps the old value', () => {
    const { state, org } = fixture();
    const before = evaluatorOf(state, org).accessIp;
    expect(mustFail(updateEvaluator(state, org, { accessIp: '999.1.2.3' }, NOW))).toMatch(/not a valid/);
    expect(evaluatorOf(state, org).accessIp).toBe(before);
  });

  it('recognises the documentation ranges', () => {
    expect(isDocumentationIp('192.0.2.45')).toBe(true);
    expect(isDocumentationIp('198.51.100.7')).toBe(true);
    expect(isDocumentationIp('203.0.113.24')).toBe(true);
    expect(isDocumentationIp('2001:db8::5')).toBe(true);
    expect(isDocumentationIp('8.8.8.8')).toBe(false);
    expect(isDocumentationIp('192.0.3.1')).toBe(false);
    expect(isDocumentationIp('2001:db9::1')).toBe(false);
  });
});
