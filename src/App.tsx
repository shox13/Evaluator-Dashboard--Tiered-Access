import { NavBar } from './components/NavBar';
import { useRoute, type Route } from './router';
import { AppStoreProvider, useStore } from './store/AppStore';
import { DecisionLog } from './views/DecisionLog';
import { EvaluatorDetail } from './views/EvaluatorDetail';
import { Home } from './views/Home';
import { NewEvaluator } from './views/NewEvaluator';
import { PipelineBoard } from './views/PipelineBoard';
import { RequestDetail } from './views/RequestDetail';
import { RequestQueue } from './views/RequestQueue';
import { TierGuide } from './views/TierGuide';

export function App() {
  const { route, hash } = useRoute();
  return (
    <AppStoreProvider>
      <NavBar route={route} />
      <NoticeBar />
      {/* Keyed by the hash so each view starts fresh (e.g. queue filters from a link). */}
      <main key={hash}>
        <View route={route} />
      </main>
    </AppStoreProvider>
  );
}

function View({ route }: { route: Route }) {
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'board':
      return <PipelineBoard />;
    case 'queue':
      return <RequestQueue evaluatorId={route.evaluatorId} />;
    case 'request':
      return <RequestDetail id={route.id} />;
    case 'newEvaluator':
      return <NewEvaluator />;
    case 'evaluator':
      return <EvaluatorDetail id={route.id} />;
    case 'log':
      return <DecisionLog />;
    case 'tiers':
      return <TierGuide />;
  }
}

function NoticeBar() {
  const { notice, persistent } = useStore();
  return (
    <>
      {!persistent && (
        <div className="storage-warning" role="status">
          This browser is blocking storage for this page, so changes will be lost when you close it. Use Export JSON
          to keep a copy, or open the file in Chrome, Edge or Firefox.
        </div>
      )}
      <div className="notice-slot" aria-live="polite">
        {notice && <div className={`notice notice-${notice.kind}`}>{notice.text}</div>}
      </div>
    </>
  );
}
