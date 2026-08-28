import { useEffect, useRef, useState, useCallback } from 'react';
import { antiCheatService, AntiCheatService } from '../services/antiCheat/antiCheatService';

interface UseAntiCheatOptions {
  onViolation?: (event: any) => void;
  onLock?: () => void;
  autoSubmitOnViolation?: boolean;
  severityThreshold?: 'low' | 'medium' | 'high' | 'critical';
  enableFullscreen?: boolean; // Default: true
}

export const useAntiCheat = (options: UseAntiCheatOptions = {}) => {
  const [isLocked, setIsLocked] = useState(false);
  const [violations, setViolations] = useState<any[]>([]);
  const serviceRef = useRef<AntiCheatService>(antiCheatService);
  const fullscreenEnforced = useRef(false);
  const listenersSetup = useRef(false);
  const isMounted = useRef(true);

  // Configure service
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
  }, [options.autoSubmitOnViolation, options.severityThreshold]);

  // Setup event listeners - ONLY ONCE
  useEffect(() => {
    // Prevent multiple setups
    if (listenersSetup.current) return;
    listenersSetup.current = true;
    isMounted.current = true;

    console.log('🔒 Setting up anti-cheat listeners');

    const onViolation = (event: any) => {
      if (!isMounted.current) return;
      setViolations(prev => [...prev, event]);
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

    // Enforce anti-cheat (block shortcuts, copy/paste, etc.)
    serviceRef.current.enforceAntiCheat();

    return () => {
      isMounted.current = false;
      console.log('🔓 Cleaning up anti-cheat listeners');
      serviceRef.current.off('violation', onViolation);
      serviceRef.current.off('lock', onLock);
      serviceRef.current.cleanup();
      listenersSetup.current = false;
    };
  }, []); // Empty dependency array - runs only once

  // Force fullscreen function (can be called from component with user gesture)
  const forceFullscreen = useCallback(async () => {
    try {
      await serviceRef.current.forceFullscreen();
      fullscreenEnforced.current = true;
      return true;
    } catch (error) {
      console.warn('Fullscreen could not be enforced:', error);
      return false;
    }
  }, []);

  const logCheatEvent = useCallback((type: string, details: any, severity?: 'low' | 'medium' | 'high' | 'critical') => {
    return serviceRef.current.logCheatEvent(type, details, severity);
  }, []);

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