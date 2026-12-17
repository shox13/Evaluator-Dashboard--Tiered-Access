import { MIN_RATIONALE_LENGTH } from '../config';
import { daysBetween } from './dates';
import {
  RATIONALE_STATUSES,
  type Accreditation,
  type Evaluator,
  type RequestStatus,
  type Tier,
} from './types';

// ---------- IP addresses ----------

const IPV4_OCTET = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4 = new RegExp(`^${IPV4_OCTET}(\\.${IPV4_OCTET}){3}$`);
const HEX_GROUP = /^[0-9a-fA-F]{1,4}$/;

export function isIpv4(value: string): boolean {
  return IPV4.test(value);
}

export function isIpv6(value: string): boolean {
  if (!value.includes(':')) return false;
  let text = value;
  // An embedded IPv4 address (e.g. ::ffff:192.0.2.1) takes the place of two groups.
  const lastColon = text.lastIndexOf(':');
  const tail = text.slice(lastColon + 1);
  if (tail.includes('.')) {
    if (!isIpv4(tail)) return false;
    text = `${text.slice(0, lastColon + 1)}0:0`;
  }
  const halves = text.split('::');
  if (halves.length > 2) return false;
  const groups = (part: string) => (part === '' ? [] : part.split(':'));
  if (halves.length === 2) {
    const head = groups(halves[0]);
    const rest = groups(halves[1]);
    return [...head, ...rest].every((g) => HEX_GROUP.test(g)) && head.length + rest.length <= 7;
  }
  const all = text.split(':');
  return all.length === 8 && all.every((g) => HEX_GROUP.test(g));
}

export function isValidIp(value: string): boolean {
  return isIpv4(value) || isIpv6(value);
}

/** Documentation ranges: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 and 2001:db8::/32. */
export function isDocumentationIp(value: string): boolean {
  if (isIpv4(value)) {
    return ['192.0.2.', '198.51.100.', '203.0.113.'].some((p) => value.startsWith(p));
  }
  return isIpv6(value) && /^2001:0{0,3}db8(:|$)/i.test(value);
}

/** Error for an access IP, or null. An empty value is allowed (not yet known). */
export function ipError(value: string): string | null {
  const v = value.trim();
  if (v === '' || isValidIp(v)) return null;
  return `"${value}" is not a valid IPv4 or IPv6 address.`;
}

// ---------- Request decisions ----------

/** Rule 1: decisions and escalations need a rationale of at least 20 characters. */
export function rationaleError(status: RequestStatus, rationale: string): string | null {
  if (!RATIONALE_STATUSES.includes(status)) return null;
  const length = rationale.trim().length;
  if (length >= MIN_RATIONALE_LENGTH) return null;
  return `A rationale of at least ${MIN_RATIONALE_LENGTH} characters is required to set the status to ${status} (currently ${length}).`;
}

/** Rule 2: Approved with conditions needs the conditions field. */
export function conditionsError(status: RequestStatus, conditions: string): string | null {
  if (status !== 'Approved with conditions' || conditions.trim() !== '') return null;
  return 'Conditions are required when the status is Approved with conditions.';
}

// ---------- Accreditation (rule 15) ----------

/** What makes an accreditation invalid on `now`; empty when it is valid. */
export function accreditationProblems(acc: Accreditation, now: Date): string[] {
  const problems: string[] = [];
  if (acc.body.trim() === '') problems.push('missing accreditation body');
  if (acc.certificateNumber.trim() === '') problems.push('missing certificate number');
  if (!acc.certificateAttached || acc.certificateFile.trim() === '') problems.push('missing certificate file');
  if (acc.expiresAt && daysBetween(acc.expiresAt, now) > 0) problems.push(`expired on ${acc.expiresAt.slice(0, 10)}`);
  return problems;
}

export function isValidAccreditation(acc: Accreditation, now: Date): boolean {
  return accreditationProblems(acc, now).length === 0;
}

export function hasValidAccreditation(evaluator: Evaluator, now: Date): boolean {
  return evaluator.accreditations.some((a) => isValidAccreditation(a, now));
}

/** Null when the evaluator holds a valid accreditation; otherwise a message naming what is missing. */
export function accreditationBlock(evaluator: Evaluator, now: Date): string | null {
  if (hasValidAccreditation(evaluator, now)) return null;
  if (evaluator.accreditations.length === 0) {
    return `No accreditation held: ${evaluator.name} needs an accreditation with a certificate number and an uploaded certificate file.`;
  }
  const details = evaluator.accreditations
    .map((a) => `${a.body.trim() || 'Unnamed accreditation'}: ${accreditationProblems(a, now).join(', ')}`)
    .join('; ');
  return `No valid accreditation held (${details}).`;
}

// ---------- Tiers (rules 8, 9, 15) ----------

/** Null if `tier` may be assigned (as tier or interim tier); otherwise every reason it may not. */
export function tierBlock(evaluator: Evaluator, tier: Tier | null, now: Date): string | null {
  if (tier === null) return null;
  const problems: string[] = [];
  if (!evaluator.dataRetentionAccepted) {
    problems.push('Data retention has not been accepted, so no tier can be assigned.');
  }
  if (evaluator.applicantType === 'Individual' && tier !== 'Tier 1') {
    problems.push(`Individuals can hold Tier 1 only, so ${tier} cannot be assigned.`);
  }
  const acc = accreditationBlock(evaluator, now);
  if (acc) problems.push(acc);
  return problems.length ? problems.join(' ') : null;
}
