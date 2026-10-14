// src/main.tsx
// ⚠️ CRITICAL: This block must come BEFORE any import that touches Supabase.
// ES imports are hoisted, so if this code lives in App.tsx or an imported
// module, it may run AFTER Supabase has already captured navigator.locks.

if (typeof navigator !== 'undefined' && (navigator as any).locks) {
  const passThrough = async (
    _name: string,
    _optionsOrCallback: any,
    _maybeCallback?: any
  ) => {
    const cb =
      typeof _optionsOrCallback === 'function'
        ? _optionsOrCallback
        : _maybeCallback;
    return cb ? cb() : undefined;
  };

  (navigator as any).locks.lock = passThrough;
  (navigator as any).locks.request = passThrough;

  // eslint-disable-next-line no-console
  console.log('🔓 navigator.locks disabled for this session');
}

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);