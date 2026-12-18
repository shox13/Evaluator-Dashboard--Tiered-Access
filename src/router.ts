// Minimal hash routing: #/home (the default), #/board, #/queue, #/queue?evaluator=ID, #/requests/ID,
// #/evaluators/new, #/evaluators/ID, #/log, #/tiers.

import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'board' }
  | { name: 'queue'; evaluatorId?: string }
  | { name: 'request'; id: string }
  | { name: 'newEvaluator' }
  | { name: 'evaluator'; id: string }
  | { name: 'log' }
  | { name: 'tiers' };

export function parseHash(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const params = new URLSearchParams(query);
  switch (parts[0]) {
    case 'board':
      return { name: 'board' };
    case 'queue':
      return { name: 'queue', evaluatorId: params.get('evaluator') ?? undefined };
    case 'requests':
      return parts[1] ? { name: 'request', id: parts[1] } : { name: 'queue' };
    case 'evaluators':
      if (parts[1] === 'new') return { name: 'newEvaluator' };
      return parts[1] ? { name: 'evaluator', id: parts[1] } : { name: 'board' };
    case 'log':
      return { name: 'log' };
    case 'tiers':
      return { name: 'tiers' };
    default:
      return { name: 'home' };
  }
}

export function href(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/home';
    case 'board':
      return '#/board';
    case 'queue':
      return route.evaluatorId ? `#/queue?evaluator=${encodeURIComponent(route.evaluatorId)}` : '#/queue';
    case 'request':
      return `#/requests/${encodeURIComponent(route.id)}`;
    case 'newEvaluator':
      return '#/evaluators/new';
    case 'evaluator':
      return `#/evaluators/${encodeURIComponent(route.id)}`;
    case 'log':
      return '#/log';
    case 'tiers':
      return '#/tiers';
  }
}

export function navigate(route: Route): void {
  window.location.hash = href(route);
}

export function useRoute(): { route: Route; hash: string } {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return { route: parseHash(hash), hash };
}
