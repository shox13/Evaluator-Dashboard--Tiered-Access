import { NavBar } from './components/NavBar';
import { useRoute, type Route } from './router';
import { AppStoreProvider, useStore } from './store/AppStore';
import { DecisionLog } from './views/DecisionLog';
import { EvaluatorDetail } from './views/EvaluatorDetail';
import { NewEvaluator } from './views/NewEvaluator';
import { PipelineBoard } from './views/PipelineBoard';
import { RequestDetail } from './views/RequestDetail';
import { RequestQueue } from './views/RequestQueue';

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
  }
}

function NoticeBar() {
  const { notice } = useStore();
  return (
    <div className="notice-slot" aria-live="polite">
      {notice && <div className={`notice notice-${notice.kind}`}>{notice.text}</div>}
    </div>
  );
}
