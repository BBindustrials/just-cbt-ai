import { useEffect, useState } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  checkForAppUpdate,
  openDownload,
  UpdateInfo,
} from '../services/supabase/appUpdate';
import './AppUpdateGate.css';

export const AppUpdateGate = ({ children }: { children: React.ReactNode }) => {
  const [info, setInfo] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    checkForAppUpdate().then(setInfo);

    // Re-check when the app resumes from background
    let listener: any;
    if (Capacitor.isNativePlatform()) {
      App.addListener('resume', () => {
        checkForAppUpdate().then(setInfo);
      }).then((l) => (listener = l));
    }
    return () => {
      listener?.remove?.();
    };
  }, []);

  // ---- Mandatory update: block everything ----
  if (info?.isMandatory) {
    return (
      <div className="update-gate">
        <div className="update-card">
          <div className="update-icon">🚀</div>
          <h1>Update Required</h1>
          <p>
            Version <strong>{info.latest}</strong> is required to continue using
            JustCBT. You are currently on <strong>{info.current}</strong>.
          </p>
          {info.notes && <pre className="update-notes">{info.notes}</pre>}
          <button
            className="btn-primary"
            onClick={() => openDownload(info.downloadUrl)}
          >
            Download Update
          </button>
        </div>
      </div>
    );
  }

  // ---- Optional update: dismissible banner ----
  return (
    <>
      {info && (
        <div className="update-banner">
          <span>✨ New version {info.latest} available</span>
          <button onClick={() => openDownload(info.downloadUrl)}>Update</button>
          <button className="update-banner-close" onClick={() => setInfo(null)}>
            ✕
          </button>
        </div>
      )}
      {children}
    </>
  );
};