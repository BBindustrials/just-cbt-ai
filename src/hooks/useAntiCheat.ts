import { useEffect, useRef, useState, useCallback } from 'react';
import { antiCheatService, AntiCheatService } from '../services/antiCheat/antiCheatService';

interface UseAntiCheatOptions {
  onViolation?: (event: any) => void;
  onLock?: () => void;
  autoSubmitOnViolation?: boolean;
  severityThreshold?: 'low' | 'medium' | 'high' | 'critical';
  enableFullscreen?: boolean; // Kept for API compatibility
}

/**
 * Thin hook around the AntiCheatService singleton.
 *
 * IMPORTANT: The service no longer installs its own browser listeners
 * (keydown, contextmenu, blur, visibilitychange, fullscreenchange).
 * The exam component (StudentExamPortal) owns those directly so that
 * every security event flows through `recordViolation`, which is the
 * single source of truth for the violation counter and auto-submit.
 *
 * This hook only:
 *   - exposes logCheatEvent / getCheatLog for the component to call
 *   - exposes lockExam / isExamLocked for manual lock
 *   - exposes reset for cleanup
 */
export const useAntiCheat = (options: UseAntiCheatOptions = {}) => {
  const [isLocked, setIsLocked] = useState(false);
  const [violations, setViolations] = useState<any[]>([]);
  const serviceRef = useRef<AntiCheatService>(antiCheatService);
  const listenersSetup = useRef(false);
  const isMounted = useRef(true);

  // Configure service thresholds / autoSubmit — these still matter
  // if the component ever calls `service.lock()` from `recordViolation`.
  useEffect(() => {
    if (options.autoSubmitOnViolation !== undefined) {
      serviceRef.current.configure({
        autoSubmitOnViolation: options.autoSubmitOnViolation,
      });
    }
    if (options.severityThreshold) {
      serviceRef.current.configure({
        severityThreshold: options.severityThreshold,
      });
    }
    // Explicitly disable the service's own browser listeners.
    // The exam component owns them all.
    serviceRef.current.configure({
      blockDevTools: false,
      blockContextMenu: false,
      blockKeyboardShortcuts: false,
      blockTabSwitch: false,
      blockScreenCapture: false,
      fullscreenRequired: false,
    });
  }, [options.autoSubmitOnViolation, options.severityThreshold]);

  // Subscribe to the service's event bus (violation / lock).
  // We do NOT call enforceAntiCheat() — the component handles enforcement.
  useEffect(() => {
    if (listenersSetup.current) return;
    listenersSetup.current = true;
    isMounted.current = true;

    const onViolation = (event: any) => {
      if (!isMounted.current) return;
      setViolations((prev) => [...prev, event]);
      if (options.onViolation) {
        options.onViolation(event);
      }
    };

    const onLock = () => {
      if (!isMounted.current) return;
      setIsLocked(true);
      if (options.onLock) {
        options.onLock();
      }
    };

    serviceRef.current.on('violation', onViolation);
    serviceRef.current.on('lock', onLock);

    // NOTE: We intentionally do NOT call enforceAntiCheat() here.
    // The exam component installs its own listeners and calls
    // recordViolation() directly so the violation counter stays in sync.

    return () => {
      isMounted.current = false;
      serviceRef.current.off('violation', onViolation);
      serviceRef.current.off('lock', onLock);
      // Do NOT call cleanup() — it would tear down listeners we never installed.
      listenersSetup.current = false;
    };
  }, []);

  const logCheatEvent = useCallback(
    (type: string, details: any, severity?: 'low' | 'medium' | 'high' | 'critical') => {
      return serviceRef.current.logCheatEvent(type, details, severity);
    },
    []
  );

  const getCheatLog = useCallback(() => {
    return serviceRef.current.getCheatLog();
  }, []);

  const reset = useCallback(() => {
    serviceRef.current.clearCheatLog();
    setIsLocked(false);
    setViolations([]);
  }, []);

  const lockExam = useCallback(() => {
    serviceRef.current.lock();
    setIsLocked(true);
  }, []);

  const isExamLocked = useCallback(() => {
    return serviceRef.current.isExamLocked();
  }, []);

  // Kept for API compatibility — not required by the component anymore.
  const forceFullscreen = useCallback(async () => {
    try {
      await serviceRef.current.forceFullscreen();
      return true;
    } catch (error) {
      console.warn('Fullscreen could not be enforced:', error);
      return false;
    }
  }, []);

  return {
    isLocked,
    violations,
    logCheatEvent,
    getCheatLog,
    reset,
    lockExam,
    isExamLocked,
    forceFullscreen,
    service: serviceRef.current,
  };
};