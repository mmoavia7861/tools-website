import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import {installStaleChunkGuard} from './utils/staleChunkGuard.ts';
import './index.css';

// Recover once from a stale cached page after a deployment instead of
// running old chunks or failing on a deleted chunk. See staleChunkGuard.ts.
installStaleChunkGuard();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
