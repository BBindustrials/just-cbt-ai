/* eslint-disable @typescript-eslint/no-explicit-any */

// ============================================================
// PRODUCTION ANTI-CHEAT SERVICE
//
// NOTE: When used alongside `StudentExamPortal`, that component
// installs its own keydown/contextmenu/blur/visibilitychange/
// fullscreenchange listeners and calls `logCheatEvent()` directly.
// The hook `useAntiCheat` therefore calls `configure()` to disable
// this service's own browser listeners, leaving only `logCheatEvent`
// and `getCheatLog` in play. That keeps the violation counter in
// the component as the single source of truth.
//
// If you ever use this service standalone (without the exam portal),
// call `enforceAntiCheat()` after `configure({ ...all block flags true })`.
// ============================================================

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

  // Store handler references so cleanup() can actually remove them.
  private handlers: {
    contextMenu?: (e: MouseEvent) => void;
    keydown?: (e: KeyboardEvent) => void;
    copy?: (e: ClipboardEvent) => void;
    paste?: (e: ClipboardEvent) => void;
    visibility?: () => void;
    blur?: () => void;
    fullscreenChange?: (e: Event) => void;
    screenshare?: (e: Event) => void;
    screenCapture?: (e: Event) => void;
    screenShare?: (e: Event) => void;
  } = {};

  private constructor() {
    this.config = {
      fullscreenRequired: true,
      blockTabSwitch: true,
      blockCopyPaste: true,
      blockKeyboardShortcuts: true,
      blockDevTools: true,
      blockScreenCapture: true,
      blockContextMenu: true,
      // Component owns auto-submit via recordViolation(), so the
      // service should NOT lock on its own.
      autoSubmitOnViolation: false,
      severityThreshold: 'high',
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

  // ============================================
  // CORE: LOG + LOCK
  // ============================================

  public logCheatEvent(
    type: string,
    details: any,
    severity: CheatEvent['severity'] = 'medium'
  ): CheatEvent {
    const event: CheatEvent = {
      type,
      timestamp: new Date().toISOString(),
      details,
      severity,
    };

    this.cheatLog.push(event);
    this.notifyListeners('violation', event);

    if (this.onViolationCallback) {
      this.onViolationCallback(event);
    }

    if (this.shouldLock(event)) {
      this.lock();
    }

    return event;
  }

  private shouldLock(event: CheatEvent): boolean {
    if (!this.config.autoSubmitOnViolation) return false;
    if (event.severity === 'critical') return true;

    const severityLevels = ['low', 'medium', 'high', 'critical'];
    const thresholdIndex = severityLevels.indexOf(this.config.severityThreshold);
    const eventIndex = severityLevels.indexOf(event.severity);

    return eventIndex >= thresholdIndex;
  }

  public lock(): void {
    if (this.isLocked) return;
    this.isLocked = true;
    this.notifyListeners('lock', { timestamp: new Date().toISOString() });
    if (this.onLockCallback) this.onLockCallback();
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

  // ============================================
  // EVENT BUS
  // ============================================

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
    if (index > -1) callbacks.splice(index, 1);
  }

  private notifyListeners(event: string, data: any): void {
    if (!this.listeners.has(event)) return;
    this.listeners.get(event)!.forEach((callback) => {
      try {
        callback(data);
      } catch (e) {
        console.error('Error in listener:', e);
      }
    });
  }

  // ============================================
  // BROWSER PROTECTION HANDLERS
  // ============================================

  public preventContextMenu(): (e: MouseEvent) => void {
    return (e: MouseEvent) => {
      if (!this.config.blockContextMenu) return;
      e.preventDefault();
      this.logCheatEvent(
        'context_menu',
        {
          x: e.clientX,
          y: e.clientY,
          target: (e.target as HTMLElement)?.tagName,
        },
        'high'
      );
    };
  }

  public preventKeyboardShortcuts(): (e: KeyboardEvent) => void {
    return (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      // DevTools — BLOCKED
      if (e.key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        this.logCheatEvent('devtools_attempt', { key: e.key }, 'critical');
        return;
      }
      if (
        e.ctrlKey &&
        e.shiftKey &&
        (key === 'i' || key === 'j' || key === 'c')
      ) {
        e.preventDefault();
        e.stopPropagation();
        this.logCheatEvent(
          'devtools_attempt',
          { key: e.key, ctrl: e.ctrlKey, shift: e.shiftKey },
          'critical'
        );
        return;
      }
      if (e.ctrlKey && key === 'u') {
        e.preventDefault();
        e.stopPropagation();
        this.logCheatEvent('view_source_attempt', { key: e.key }, 'high');
        return;
      }

      if (!this.config.blockKeyboardShortcuts) return;

      // Copy / paste / print / save
      if (e.ctrlKey && ['c', 'v', 'p', 's'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        this.logCheatEvent(
          'keyboard_shortcut',
          { key: e.key, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey },
          'high'
        );
        return;
      }

      // Alt+Tab
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        this.logCheatEvent(
          'alt_tab',
          { key: e.key, alt: e.altKey },
          'critical'
        );
        return;
      }

      // Windows / Meta
      if (e.key === 'Meta' || e.key === 'Win') {
        e.preventDefault();
        e.stopPropagation();
        this.logCheatEvent('windows_key', { key: e.key }, 'critical');
        return;
      }

      // Print Screen
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        e.stopPropagation();
        this.logCheatEvent('print_screen', { key: e.key }, 'critical');
        return;
      }
    };
  }

  public preventCopyPaste(): (e: ClipboardEvent) => void {
    return (e: ClipboardEvent) => {
      if (!this.config.blockCopyPaste) return;
      e.preventDefault();
      const type = e.type === 'copy' ? 'copy' : 'paste';
      this.logCheatEvent(type, { type: e.type }, 'medium');
    };
  }

  public detectTabSwitch(): () => void {
    return () => {
      if (!this.config.blockTabSwitch) return;
      if (document.hidden) {
        this.logCheatEvent(
          'tab_switch',
          {
            hidden: document.hidden,
            visibilityState: document.visibilityState,
          },
          'critical'
        );
      }
    };
  }

  public detectWindowBlur(): () => void {
    return () => {
      this.logCheatEvent(
        'window_blur',
        { timestamp: new Date().toISOString() },
        'high'
      );
    };
  }

  public detectDevTools(): () => void {
    return () => {
      if (!this.config.blockDevTools) return;

      const widthDiff = window.outerWidth - window.innerWidth;
      const heightDiff = window.outerHeight - window.innerHeight;

      if (widthDiff > 200 || heightDiff > 200) {
        this.logCheatEvent(
          'dev_tools_detected',
          {
            widthDiff,
            heightDiff,
            outerWidth: window.outerWidth,
            innerWidth: window.innerWidth,
            outerHeight: window.outerHeight,
            innerHeight: window.innerHeight,
          },
          'critical'
        );
      }

      const devToolsOpen = !!(window as any).devtoolsOpen;
      if (devToolsOpen) {
        this.logCheatEvent(
          'dev_tools_open',
          { method: 'devtoolsOpen_check' },
          'critical'
        );
      }
    };
  }

  public preventScreenCapture(): (e: Event) => void {
    return (e: Event) => {
      if (!this.config.blockScreenCapture) return;
      // @ts-ignore - custom event
      if (e.type === 'screenshare' || e.type === 'screen-capture') {
        e.preventDefault();
        this.logCheatEvent('screen_capture', { type: e.type }, 'critical');
      }
    };
  }

  public preventFullscreenExit(): (e: Event) => void {
    return () => {
      if (!document.fullscreenElement) {
        this.logCheatEvent(
          'fullscreen_exit',
          { timestamp: new Date().toISOString() },
          'critical'
        );
      }
    };
  }

  public detectScreenShare(): (e: Event) => void {
    return (e: Event) => {
      // @ts-ignore - custom event
      if (e.type === 'screen-share' || e.type === 'screenshare') {
        e.preventDefault();
        this.logCheatEvent(
          'screen_share_detected',
          { type: e.type },
          'critical'
        );
      }
    };
  }

  // ============================================
  // FULLSCREEN
  // ============================================

  public forceFullscreen(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (document.fullscreenElement) {
        resolve();
        return;
      }

      if (!document.documentElement.requestFullscreen) {
        this.logCheatEvent(
          'fullscreen_not_supported',
          { error: 'Fullscreen API not available' },
          'high'
        );
        reject(new Error('Fullscreen API not available'));
        return;
      }

      try {
        document.documentElement
          .requestFullscreen()
          .then(() => {
            this.logCheatEvent(
              'fullscreen_activated',
              { timestamp: new Date().toISOString() },
              'low'
            );
            resolve();
          })
          .catch((err) => {
            const severity = err.message.includes('user gesture')
              ? 'medium'
              : 'high';
            this.logCheatEvent(
              'fullscreen_failed',
              { error: err.message, code: err.name },
              severity
            );
            reject(err);
          });
      } catch (err: any) {
        this.logCheatEvent(
          'fullscreen_failed',
          { error: err.message, code: err.name },
          'high'
        );
        reject(err);
      }
    });
  }

  // ============================================
  // ENFORCE / CLEANUP
  // ============================================

  public enforceAntiCheat(): void {
    if (this.isEnforced) {
      console.log('🔒 Anti-cheat already enforced, skipping');
      return;
    }
    this.isEnforced = true;

    console.log('🔒 Enforcing anti-cheat measures');

    // Create handlers ONCE so cleanup() can remove them.
    this.handlers.contextMenu = this.preventContextMenu();
    this.handlers.keydown = this.preventKeyboardShortcuts();
    this.handlers.copy = this.preventCopyPaste();
    this.handlers.paste = this.preventCopyPaste();
    this.handlers.visibility = this.detectTabSwitch();
    this.handlers.blur = this.detectWindowBlur();
    this.handlers.fullscreenChange = this.preventFullscreenExit();
    this.handlers.screenshare = this.preventScreenCapture();
    this.handlers.screenCapture = this.preventScreenCapture();
    this.handlers.screenShare = this.detectScreenShare();

    // Attach
    if (this.config.blockContextMenu) {
      document.addEventListener('contextmenu', this.handlers.contextMenu, true);
    }
    if (this.config.blockKeyboardShortcuts) {
      document.addEventListener('keydown', this.handlers.keydown, true);
    }
    if (this.config.blockCopyPaste) {
      document.addEventListener('copy', this.handlers.copy, true);
      document.addEventListener('paste', this.handlers.paste, true);
    }
    if (this.config.blockTabSwitch) {
      document.addEventListener(
        'visibilitychange',
        this.handlers.visibility,
        true
      );
      window.addEventListener('blur', this.handlers.blur, true);
    }
    if (this.config.blockScreenCapture) {
      document.addEventListener('screenshare', this.handlers.screenshare, true);
      document.addEventListener(
        'screen-capture',
        this.handlers.screenCapture,
        true
      );
      document.addEventListener('screen-share', this.handlers.screenShare, true);
    }
    if (this.config.fullscreenRequired) {
      document.addEventListener(
        'fullscreenchange',
        this.handlers.fullscreenChange,
        true
      );
    }

    // DevTools detection interval
    if (this.config.blockDevTools && this.devToolsIntervalId === null) {
      this.devToolsIntervalId = window.setInterval(
        this.detectDevTools(),
        1000
      );
    }

    // Attempt initial fullscreen (will fail without user gesture — OK)
    this.forceFullscreen().catch(() => {
      console.log('🔒 Fullscreen requires user gesture — waiting for component');
    });

    console.log('🔒 Anti-cheat enforced successfully');
  }

  public cleanup(): void {
    if (!this.isEnforced) {
      console.log('🔓 Anti-cheat already cleaned up, skipping');
      return;
    }

    console.log('🔓 Cleaning up anti-cheat measures');

    if (this.devToolsIntervalId !== null) {
      clearInterval(this.devToolsIntervalId);
      this.devToolsIntervalId = null;
    }

    // Remove using the SAME references we added.
    if (this.handlers.contextMenu)
      document.removeEventListener(
        'contextmenu',
        this.handlers.contextMenu,
        true
      );
    if (this.handlers.keydown)
      document.removeEventListener('keydown', this.handlers.keydown, true);
    if (this.handlers.copy)
      document.removeEventListener('copy', this.handlers.copy, true);
    if (this.handlers.paste)
      document.removeEventListener('paste', this.handlers.paste, true);
    if (this.handlers.visibility)
      document.removeEventListener(
        'visibilitychange',
        this.handlers.visibility,
        true
      );
    if (this.handlers.blur)
      window.removeEventListener('blur', this.handlers.blur, true);
    if (this.handlers.fullscreenChange)
      document.removeEventListener(
        'fullscreenchange',
        this.handlers.fullscreenChange,
        true
      );
    if (this.handlers.screenshare)
      document.removeEventListener(
        'screenshare',
        this.handlers.screenshare,
        true
      );
    if (this.handlers.screenCapture)
      document.removeEventListener(
        'screen-capture',
        this.handlers.screenCapture,
        true
      );
    if (this.handlers.screenShare)
      document.removeEventListener(
        'screen-share',
        this.handlers.screenShare,
        true
      );

    // Reset stored handlers
    this.handlers = {};
    this.isEnforced = false;
    console.log('🔓 Anti-cheat cleaned up successfully');
  }

  public resetLock(): void {
    this.isLocked = false;
  }
}

export const antiCheatService = AntiCheatService.getInstance();