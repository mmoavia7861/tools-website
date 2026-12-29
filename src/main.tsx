import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import {installStaleChunkGuard} from './utils/staleChunkGuard.ts';
import './index.css';

// Recover once from a stale cached page after a deployment instead of
// running old chunks or failing on a deleted chunk. See staleChunkGuard.ts.
installStaleChunkGuard();

// Tell public/boot-guard.js the app mounted, so it does not trigger a
// stale-cache recovery reload. Set before render: reaching this line at
// all proves the current entry bundle loaded.
document.documentElement.dataset.tcMounted = '1';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
