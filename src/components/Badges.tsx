import { AGE_BADGE_THRESHOLDS } from '../config';
import { ageBadge, isPastReviewTarget } from '../domain/dates';
import type { AccessRequest, PaymentStatus, RequestStatus } from '../domain/types';
import { formatDate, plural } from '../format';

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function AgeBadge({ days }: { days: number }) {
  const level = ageBadge(days);
  const title = `Neutral under ${AGE_BADGE_THRESHOLDS.AMBER_FROM} days, amber ${AGE_BADGE_THRESHOLDS.AMBER_FROM}–${AGE_BADGE_THRESHOLDS.RED_ABOVE}, red over ${AGE_BADGE_THRESHOLDS.RED_ABOVE}`;
  return (
    <span className={`badge badge-${level}`} title={title}>
      {plural(days, 'day')}
    </span>
  );
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  return <span className={`badge status status-${slug(status)}`}>{status}</span>;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <span className={`badge ${status === 'Overdue' ? 'badge-red' : 'badge-plain'}`}>{status}</span>;
}

export function RequestFlags({ request, now }: { request: AccessRequest; now: Date }) {
  return (
    <>
      {request.externalReviewRequired && <span className="badge badge-info">External review</span>}
      {isPastReviewTarget(request, now) && (
        <span className="badge badge-red" title={`Review target was ${formatDate(request.reviewDueAt)}`}>
          Past review target
        </span>
      )}
    </>
  );
}
