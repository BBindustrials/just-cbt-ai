import { useEffect } from 'react';
import './App.css';
import { AppRouter } from './routes/AppRouter';
import { recoverSession } from './services/supabase/supabaseClient';

function App() {
  // ============================================================
  // TAB-SWITCH RECOVERY
  //
  // Chrome throttles timers on backgrounded tabs, so Supabase's
  // auto token refresh can miss its schedule. When the user comes
  // back and clicks a dashboard section, the query fires with an
  // expired token, the auth client tries to refresh at that exact
  // moment, and every subsequent query hangs until the refresh
  // completes — sometimes never, until the page is refreshed.
  //
  // This effect pre-empts that:
  //
  //   1. When the tab becomes visible again, immediately check if
  //      the session token is stale and refresh it BEFORE the user
  //      clicks anything. By the time they click, the token is
  //      already fresh and the query runs normally.
  //
  //   2. If the tab was backgrounded for more than 30 minutes,
  //      hard-reload the page. This guarantees a clean JS context,
  //      fresh token, and no stuck navigator.locks — bulletproof
  //      recovery for long background sessions. Users lose their
  //      scroll position and any unsaved form data, so we only
  //      trigger this after a substantial absence.
  // ============================================================
  useEffect(() => {
    let backgroundedAt: number | null = null;

    const handleVisibility = async () => {
      // Record when we left
      if (document.visibilityState === 'hidden') {
        backgroundedAt = Date.now();
        return;
      }

      // Only act when we come back
      if (document.visibilityState !== 'visible') return;

      // ---- 30 min away → hard reload ----
      if (
        backgroundedAt &&
        Date.now() - backgroundedAt > 30 * 60 * 1000
      ) {
        console.log(
          '🔄 Tab was backgrounded for 30+ minutes. Reloading to recover session.'
        );
        window.location.reload();
        return;
      }

      backgroundedAt = null;

      // ---- Otherwise, silently recover the session ----
      try {
        await recoverSession();
      } catch (err) {
        console.warn('recoverSession on visibility failed:', err);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, []);

  return <AppRouter />;
}

export default App;