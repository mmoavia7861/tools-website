import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Shows an install offer only when the browser itself says the site is
 * installable (beforeinstallprompt) and the app is not already running
 * installed. No fake "download our app" claim when the browser offers
 * nothing.
 */
export const InstallAppBanner: React.FC = () => {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (standalone) return;
    const handler = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!promptEvent || dismissed) return null;

  return (
    <div className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <p className="min-w-0 flex-1 text-sm text-slate-700">
          <span className="font-bold text-slate-900">Install ToolsCresta</span> — keep the 33
          free tools one tap away, no app store needed.
        </p>
        <button
          type="button"
          onClick={() => {
            void promptEvent.prompt();
            void promptEvent.userChoice.then(() => setPromptEvent(null));
          }}
          className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Install app</span>
        </button>
        <button
          type="button"
          aria-label="Dismiss install offer"
          onClick={() => setDismissed(true)}
          className="text-slate-400 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
