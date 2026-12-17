import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

/** Shows a readable message instead of a blank page if rendering fails. */
class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="boot-message">
        <h1>Something went wrong</h1>
        <p>Try reloading the page. If it keeps happening, send this message to whoever shared the app:</p>
        <pre>{String(this.state.error.message || this.state.error)}</pre>
      </div>
    );
  }
}

const root = document.getElementById('root')!;
root.setAttribute('data-started', 'true');
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
