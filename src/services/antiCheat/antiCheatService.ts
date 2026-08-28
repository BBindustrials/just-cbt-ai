/* eslint-disable @typescript-eslint/no-explicit-any */

interface CheatEvent {
  type: string;
  timestamp: string;
  details: any;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

interface AntiCheatConfig {
  fullscreenRequired: boolean;
  blockTabSwitch: boolean;
  blockCopyPaste: boolean;
  blockKeyboardShortcuts: boolean;
  blockDevTools: boolean;
  blockScreenCapture: boolean;
  blockContextMenu: boolean;
  autoSubmitOnViolation: boolean;
  severityThreshold: 'low' | 'medium' | 'high' | 'critical';
}

export class AntiCheatService {
  private static instance: AntiCheatService;
  private cheatLog: CheatEvent[] = [];
  private isLocked: boolean = false;
  private config: AntiCheatConfig;
  private onViolationCallback?: (event: CheatEvent) => void;
  private onLockCallback?: () => void;
  private listeners: Map<string, Function[]> = new Map();
  private isEnforced: boolean = false;
  private devToolsIntervalId: number | null = null;

  private constructor() {
    this.config = {
      fullscreenRequired: true,
      blockTabSwitch: true,
      blockCopyPaste: true,
      blockKeyboardShortcuts: true,
      blockDevTools: true,
      blockScreenCapture: true,
      blockContextMenu: true,
      autoSubmitOnViolation: true,
      severityThreshold: 'medium',
    };
  }

  public static getInstance(): AntiCheatService {
    if (!AntiCheatService.instance) {
      AntiCheatService.instance = new AntiCheatService();
    }
    return AntiCheatService.instance;
  }

  public configure(config: Partial<AntiCheatConfig>): void {
    this.config = { ...this.config, ...config };
  }

  public onViolation(callback: (event: CheatEvent) => void): void {
    this.onViolationCallback = callback;
  }

  public onLock(callback: () => void): void {
    this.onLockCallback = callback;
  }

  public logCheatEvent(type: string, details: any, severity: CheatEvent['severity'] = 'medium'): CheatEvent {
    const event: CheatEvent = {
      type,
      timestamp: new Date().toISOString(),
      details,
      severity,
    };

    this.cheatLog.push(event);
    
    // Notify listeners
    this.notifyListeners('violation', event);
    
    if (this.onViolationCallback) {
      this.onViolationCallback(event);
    }

    // Check if we should lock
    if (this.shouldLock(event)) {
      this.lock();
    }

    return event;
  }

  private shouldLock(event: CheatEvent): boolean {
    if (!this.config.autoSubmitOnViolation) return false;
    
    // Critical severity always locks
    if (event.severity === 'critical') return true;
    
    // Check if severity meets threshold
    const severityLevels = ['low', 'medium', 'high', 'critical'];
    const thresholdIndex = severityLevels.indexOf(this.config.severityThreshold);
    const eventIndex = severityLevels.indexOf(event.severity);
    
    return eventIndex >= thresholdIndex;
  }

  public lock(): void {
    if (this.isLocked) return;
    this.isLocked = true;
    this.notifyListeners('lock', { timestamp: new Date().toISOString() });
    if (this.onLockCallback) {
      this.onLockCallback();
    }
  }

  public isExamLocked(): boolean {
    return this.isLocked;
  }

  public getCheatLog(): CheatEvent[] {
    return [...this.cheatLog];
  }

  public clearCheatLog(): void {
    this.cheatLog = [];
  }

  public on(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  public off(event: string, callback: Function): void {
    if (!this.listeners.has(event)) return;
    const callbacks = this.listeners.get(event)!;
    const index = callbacks.indexOf(callback);
    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  private notifyListeners(event: string, data: any): void {
    if (!this.listeners.has(event)) return;
    this.listeners.get(event)!.forEach(callback => {
      try {
        callback(data);
      } catch (e) {
        console.error('Error in listener:', e);
      }
    });
  }

  // ============================================
  // BROWSER PROTECTION METHODS
  // ============================================

  public preventContextMenu(): (e: MouseEvent) => void {
    return (e: MouseEvent) => {
      e.preventDefault();
      this.logCheatEvent('context_menu', {
        x: e.clientX,
        y: e.clientY,
        target: (e.target as HTMLElement)?.tagName,
      }, 'high');
      return false;
    };
  }

  public preventKeyboardShortcuts(): (e: KeyboardEvent) => void {
    return (e: KeyboardEvent) => {
      // Ctrl+C, Ctrl+V, Ctrl+P, Ctrl+S
      if (e.ctrlKey && ['c', 'v', 'p', 's'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        this.logCheatEvent('keyboard_shortcut', {
          key: e.key,
          ctrl: e.ctrlKey,
          shift: e.shiftKey,
          alt: e.altKey,
        }, 'high');
        return false;
      }

      // Ctrl+Shift+I (Dev Tools)
      if (e.ctrlKey && e.shiftKey && e.key === 'I') {
        e.preventDefault();
        this.logCheatEvent('dev_tools_shortcut', {
          key: e.key,
          ctrl: e.ctrlKey,
          shift: e.shiftKey,
        }, 'critical');
        return false;
      }

      // F12 (Dev Tools)
      if (e.key === 'F12') {
        e.preventDefault();
        this.logCheatEvent('dev_tools_f12', {
          key: e.key,
        }, 'critical');
        return false;
      }

      // Alt+Tab
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        this.logCheatEvent('alt_tab', {
          key: e.key,
          alt: e.altKey,
        }, 'critical');
        return false;
      }

      // Windows Key / Meta
      if (e.key === 'Meta' || e.key === 'Win') {
        e.preventDefault();
        this.logCheatEvent('windows_key', {
          key: e.key,
        }, 'critical');
        return false;
      }

      // Print Screen
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        this.logCheatEvent('print_screen', {
          key: e.key,
        }, 'critical');
        return false;
      }

      return true;
    };
  }

  public preventCopyPaste(): (e: ClipboardEvent) => void {
    return (e: ClipboardEvent) => {
      e.preventDefault();
      const type = e.type === 'copy' ? 'copy' : 'paste';
      this.logCheatEvent(type, {
        type: e.type,
      }, 'medium');
      return false;
    };
  }

  public detectTabSwitch(): () => void {
    return () => {
      if (document.hidden) {
        this.logCheatEvent('tab_switch', {
          hidden: document.hidden,
          visibilityState: document.visibilityState,
        }, 'critical');
      }
    };
  }

  public detectWindowBlur(): () => void {
    return () => {
      this.logCheatEvent('window_blur', {
        timestamp: new Date().toISOString(),
      }, 'high');
    };
  }

  public detectDevTools(): () => void {
    return () => {
      const widthDiff = window.outerWidth - window.innerWidth;
      const heightDiff = window.outerHeight - window.innerHeight;
      
      // Detect dev tools by size difference
      if (widthDiff > 200 || heightDiff > 200) {
        this.logCheatEvent('dev_tools_detected', {
          widthDiff,
          heightDiff,
          outerWidth: window.outerWidth,
          innerWidth: window.innerWidth,
          outerHeight: window.outerHeight,
          innerHeight: window.innerHeight,
        }, 'critical');
      }

      // Detect by element inspection
      const devToolsOpen = !!(window as any).devtoolsOpen;
      if (devToolsOpen) {
        this.logCheatEvent('dev_tools_open', {
          method: 'devtoolsOpen_check',
        }, 'critical');
      }
    };
  }

  public preventScreenCapture(): (e: Event) => void {
    return (e: Event) => {
      // @ts-ignore - screenshare event
      if (e.type === 'screenshare' || e.type === 'screen-capture') {
        e.preventDefault();
        this.logCheatEvent('screen_capture', {
          type: e.type,
        }, 'critical');
      }
    };
  }

  public preventFullscreenExit(): (e: Event) => void {
    return (e: Event) => {
      if (!document.fullscreenElement) {
        this.logCheatEvent('fullscreen_exit', {
          timestamp: new Date().toISOString(),
        }, 'critical');
      }
    };
  }

  public forceFullscreen(): Promise<void> {
    return new Promise((resolve, reject) => {
      // Check if already in fullscreen
      if (document.fullscreenElement) {
        resolve();
        return;
      }

      // Check if we're in an iframe or the API is not available
      if (!document.documentElement.requestFullscreen) {
        this.logCheatEvent('fullscreen_not_supported', {
          error: 'Fullscreen API not available',
        }, 'high');
        reject(new Error('Fullscreen API not available'));
        return;
      }

      try {
        document.documentElement.requestFullscreen()
          .then(() => {
            this.logCheatEvent('fullscreen_activated', {
              timestamp: new Date().toISOString(),
            }, 'low');
            resolve();
          })
          .catch((err) => {
            // Don't log as critical if it's a user gesture issue
            const severity = err.message.includes('user gesture') ? 'medium' : 'high';
            this.logCheatEvent('fullscreen_failed', {
              error: err.message,
              code: err.name,
            }, severity);
            reject(err);
          });
      } catch (err: any) {
        this.logCheatEvent('fullscreen_failed', {
          error: err.message,
          code: err.name,
        }, 'high');
        reject(err);
      }
    });
  }

  public detectScreenShare(): (e: Event) => void {
    return (e: Event) => {
      // @ts-ignore - screen-share event
      if (e.type === 'screen-share' || e.type === 'screenshare') {
        e.preventDefault();
        this.logCheatEvent('screen_share_detected', {
          type: e.type,
        }, 'critical');
      }
    };
  }

  // ============================================
  // ENFORCE ANTI-CHEAT
  // ============================================
  
  public enforceAntiCheat(): void {
    // Prevent double enforcement
    if (this.isEnforced) {
      console.log('🔒 Anti-cheat already enforced, skipping');
      return;
    }
    this.isEnforced = true;
  
    console.log('🔒 Enforcing anti-cheat measures');
  
    // Prevent context menu
    document.addEventListener('contextmenu', this.preventContextMenu());
  
    // Prevent keyboard shortcuts
    document.addEventListener('keydown', this.preventKeyboardShortcuts());
  
    // Prevent copy/paste
    document.addEventListener('copy', this.preventCopyPaste());
    document.addEventListener('paste', this.preventCopyPaste());
  
    // Detect tab switch
    document.addEventListener('visibilitychange', this.detectTabSwitch());
  
    // Detect window blur
    window.addEventListener('blur', this.detectWindowBlur());
  
    // Detect dev tools
    if (this.devToolsIntervalId === null) {
      this.devToolsIntervalId = window.setInterval(this.detectDevTools(), 1000);
    }
  
    // Prevent screen capture
    document.addEventListener('screenshare', this.preventScreenCapture());
    document.addEventListener('screen-capture', this.preventScreenCapture());
  
    // Prevent fullscreen exit
    document.addEventListener('fullscreenchange', this.preventFullscreenExit());
  
    // Detect screen share
    document.addEventListener('screen-share', this.detectScreenShare());
  
    // Try to force fullscreen (will fail without user gesture, but that's okay)
    this.forceFullscreen().catch(() => {
      // Don't log as critical - it will be handled by the component with user gesture
      console.log('🔒 Fullscreen requires user gesture - waiting for component to trigger');
    });
  
    console.log('🔒 Anti-cheat enforced successfully');
  }
  
  public cleanup(): void {
    // Only clean up if we're actually enforced
    if (!this.isEnforced) {
      console.log('🔓 Anti-cheat already cleaned up, skipping');
      return;
    }
  
    console.log('🔓 Cleaning up anti-cheat measures');
  
    // Clear dev tools interval
    if (this.devToolsIntervalId !== null) {
      clearInterval(this.devToolsIntervalId);
      this.devToolsIntervalId = null;
    }
  
    // Remove all listeners
    document.removeEventListener('contextmenu', this.preventContextMenu());
    document.removeEventListener('keydown', this.preventKeyboardShortcuts());
    document.removeEventListener('copy', this.preventCopyPaste());
    document.removeEventListener('paste', this.preventCopyPaste());
    document.removeEventListener('visibilitychange', this.detectTabSwitch());
    window.removeEventListener('blur', this.detectWindowBlur());
    document.removeEventListener('screenshare', this.preventScreenCapture());
    document.removeEventListener('screen-capture', this.preventScreenCapture());
    document.removeEventListener('fullscreenchange', this.preventFullscreenExit());
    document.removeEventListener('screen-share', this.detectScreenShare());
  
    this.isEnforced = false;
    console.log('🔓 Anti-cheat cleaned up successfully');
  }
}

export const antiCheatService = AntiCheatService.getInstance();