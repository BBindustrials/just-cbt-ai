import { useEffect } from 'react';
import './App.css';
import { AppRouter } from './routes/AppRouter';
import { recoverSession } from './services/supabase/supabaseClient';

function App() {
  // ============================================================
  // 1. TAB-SWITCH RECOVERY (Web Only)
  // ============================================================
  useEffect(() => {
    let backgroundedAt: number | null = null;

    const handleVisibility = async () => {
      if (document.visibilityState === 'hidden') {
        backgroundedAt = Date.now();
        return;
      }

      if (document.visibilityState !== 'visible') return;

      // If tab was backgrounded for > 30 mins, hard reload
      if (backgroundedAt && Date.now() - backgroundedAt > 30 * 60 * 1000) {
        console.log('🔄 Tab was backgrounded for 30+ minutes. Reloading to recover session.');
        window.location.reload();
        return;
      }

      backgroundedAt = null;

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

  // ============================================================
  // 2. AUTO UPDATE CHECKER & CACHE CLEARING (Native App Only)
  // ============================================================
  useEffect(() => {
    // Detect if the app is running inside Capacitor (Android/iOS) or Tauri (Desktop)
    const isNativeApp = 
      window.location.protocol === 'capacitor:' || 
      window.location.protocol === 'tauri:' ||
      window.navigator.userAgent.includes('JustCBTApp');

    if (!isNativeApp) return;

    const checkForUpdates = async () => {
      try {
        // Fetch the version file hosted on your live website
        const response = await fetch('https://justcbtai.com/version.json');
        const data = await response.json();

        // IMPORTANT: Update this version string every time you build a new APK
        const currentAppVersion = '1.0.0'; 

        if (data.latest_version !== currentAppVersion) {
          // Show a native prompt asking the user to update
          const shouldUpdate = window.confirm(
            `A new version of JustCBT (${data.latest_version}) is available. Would you like to download it now?`
          );

          if (shouldUpdate) {
            // Open the download link in the phone's default browser
            // (Note: You may want to use a Capacitor Browser plugin for a smoother experience)
            window.open(data.apk_url, '_system');
          }
        }
      } catch (err) {
        console.error('Update check failed:', err);
      }
    };

    // Run the check after a short delay so it doesn't block the app from loading
    const timer = setTimeout(checkForUpdates, 3000);
    return () => clearTimeout(timer);
  }, []);

  return <AppRouter />;
}

export default App;