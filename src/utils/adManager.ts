const AD_STATE_STORAGE_KEY = 'medownloader_download_ad_state_v7';
const LEGACY_KEYS = [
  'medownloader_download_ad_state_v1',
  'medownloader_download_ad_state_v2',
  'medownloader_download_ad_state_v3',
  'medownloader_download_ad_state_v4',
  'medownloader_download_ad_state_v5',
  'medownloader_download_ad_state_v6',
];
const MIN_TRIGGER_COOLDOWN_MS = 2500;
const DOWNLOAD_GESTURE_VALIDITY_MS = 1800;
const PENDING_SCRIPT_AD_GATE_WINDOW_MS = 10000;

export const POPUNDER_SCRIPT_ID = 'medownloader-popunder-ad';
export const FULLPAGE_AD_SCRIPT_SRC =
  'https://accountut.com/1/7be4aa8afca3fca3818f1ecdd7719394';

export const BANNER_AD_CONFIGS = {
  mobile: {
    key: '034f91c2727dd3259917e3577f6876f3',
    format: 'iframe' as const,
    height: 50,
    width: 320,
    params: {},
    src: 'https://bellnewyork.org/22/034f91c2727dd3259917e3577f6876f3',
  },
  desktop: {
    key: '90fceed7a5884933703d08e819e99018',
    format: 'iframe' as const,
    height: 90,
    width: 728,
    params: {},
    src: 'https://bellnewyork.org/22/90fceed7a5884933703d08e819e99018',
  },
} as const;

export interface DownloadAdState {
  hasTriggeredFirstAd: boolean;
  downloadsSinceLastAd: number;
  nextTriggerThreshold: number;
}

export interface AdTriggerOutcome {
  triggered: boolean;
  reason: 'first-download' | 'frequency-reached' | 'skipped' | 'cooldown';
  state: DownloadAdState;
}

const INTERACTIVE_EVENT_TYPES = new Set([
  'click',
  'mousedown',
  'mouseup',
  'pointerdown',
  'pointerup',
  'touchstart',
  'touchend',
  'auxclick',
  'contextmenu',
]);

let inMemoryFallbackState: DownloadAdState | null = null;
let lastTriggerTimestamp = 0;
let lastPreparedTimestamp = 0;
let lastDownloadInteractionAt = 0;

let isGuardsInstalled = false;
let scriptLoaded = false;
let scriptFailed = false;
let adGateOpen = false;
let adSessionId = 0;
let tabOpenedSessionId = -1;
let gateCloseTimer: number | null = null;
let postFireCloseTimer: number | null = null;
let activeThirdPartyListenerCount = 0;
let activeThirdPartyCallbackDepth = 0;

const listenerWrapperMap = new WeakMap<
  EventListenerOrEventListenerObject,
  EventListener
>();
const managedOverlayElements = new Set<HTMLElement>();
let restoreRuntimePatches: (() => void) | null = null;

function preserveNativeMetadata<T extends Function>(wrapper: T, original: Function): T {
  try {
    Object.defineProperty(wrapper, 'name', { value: original.name, configurable: true });
    Object.defineProperty(wrapper, 'toString', {
      value: () => original.toString(),
      configurable: true,
    });
  } catch {
    // ignore if non-configurable
  }
  return wrapper;
}

export function pickRandomAdThreshold(rng: () => number = Math.random): number {
  return 2 + Math.floor(rng() * 3); // 2, 3, or 4 downloads
}

function createDefaultState(rng: () => number = Math.random): DownloadAdState {
  return {
    hasTriggeredFirstAd: false,
    downloadsSinceLastAd: 0,
    nextTriggerThreshold: pickRandomAdThreshold(rng),
  };
}

export function loadDownloadAdState(rng: () => number = Math.random): DownloadAdState {
  if (typeof window !== 'undefined') {
    try {
      for (const oldKey of LEGACY_KEYS) {
        window.localStorage.removeItem(oldKey);
      }
      const raw = window.localStorage.getItem(AD_STATE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DownloadAdState>;
        if (
          typeof parsed.hasTriggeredFirstAd === 'boolean' &&
          typeof parsed.downloadsSinceLastAd === 'number' &&
          Number.isFinite(parsed.downloadsSinceLastAd) &&
          typeof parsed.nextTriggerThreshold === 'number' &&
          parsed.nextTriggerThreshold >= 2 &&
          parsed.nextTriggerThreshold <= 4
        ) {
          const validState: DownloadAdState = {
            hasTriggeredFirstAd: parsed.hasTriggeredFirstAd,
            downloadsSinceLastAd: Math.max(0, Math.floor(parsed.downloadsSinceLastAd)),
            nextTriggerThreshold: Math.floor(parsed.nextTriggerThreshold),
          };
          inMemoryFallbackState = validState;
          return validState;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  if (!inMemoryFallbackState) {
    inMemoryFallbackState = createDefaultState(rng);
  }
  return { ...inMemoryFallbackState };
}

export function saveDownloadAdState(state: DownloadAdState): void {
  inMemoryFallbackState = { ...state };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AD_STATE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function evaluateDownloadAdTrigger(
  current: DownloadAdState,
  nowMs: number,
  lastTriggeredMs: number,
  rng: () => number = Math.random
): { shouldTrigger: boolean; reason: AdTriggerOutcome['reason']; nextState: DownloadAdState } {
  if (lastTriggeredMs > 0 && nowMs - lastTriggeredMs < MIN_TRIGGER_COOLDOWN_MS) {
    return {
      shouldTrigger: false,
      reason: 'cooldown',
      nextState: current,
    };
  }

  // Rule 1: Compulsory ad on first Download click
  if (!current.hasTriggeredFirstAd) {
    return {
      shouldTrigger: true,
      reason: 'first-download',
      nextState: {
        hasTriggeredFirstAd: true,
        downloadsSinceLastAd: 0,
        nextTriggerThreshold: pickRandomAdThreshold(rng),
      },
    };
  }

  // Rule 2 & 3: Skip intermediate downloads; trigger randomly after 2, 3, or 4 downloads
  const nextCount = current.downloadsSinceLastAd + 1;
  if (nextCount >= current.nextTriggerThreshold) {
    return {
      shouldTrigger: true,
      reason: 'frequency-reached',
      nextState: {
        hasTriggeredFirstAd: true,
        downloadsSinceLastAd: 0,
        nextTriggerThreshold: pickRandomAdThreshold(rng),
      },
    };
  }

  return {
    shouldTrigger: false,
    reason: 'skipped',
    nextState: {
      ...current,
      downloadsSinceLastAd: nextCount,
    },
  };
}

function isFromAppSource(): boolean {
  if (activeThirdPartyCallbackDepth > 0) return false;
  try {
    const stack = new Error().stack || '';
    if (!stack || stack.includes('accountut.com')) return false;

    const appPaths = ['/src/', '/node_modules/', '/assets/', '/@vite/', '/@react-refresh'];
    const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

    // Inspect ONLY the immediate caller frame (skipping Error, isFromAppSource, and wrapper frame)
    const callerFrame = stack
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('Error'))[2];

    if (!callerFrame) return false;

    const urlMatch = callerFrame.match(/https?:\/\/[^\s):]+/i);
    if (urlMatch && currentOrigin && !urlMatch[0].startsWith(currentOrigin)) {
      return false;
    }

    return appPaths.some((p) => callerFrame.includes(p));
  } catch {
    return false;
  }
}

function isEventFromDownloadButton(event: Event): boolean {
  try {
    if (typeof event.composedPath === 'function') {
      const path = event.composedPath();
      for (const node of path) {
        if (
          node &&
          typeof (node as Element).getAttribute === 'function' &&
          (node as Element).getAttribute('data-download-trigger') === 'true'
        ) {
          return true;
        }
      }
    }
    const target = event.target as Element | null;
    if (target && typeof target.closest === 'function') {
      return Boolean(target.closest('[data-download-trigger="true"]'));
    }
    return false;
  } catch {
    return false;
  }
}

function hasRecentDownloadInteraction(): boolean {
  return (
    lastDownloadInteractionAt > 0 &&
    Date.now() - lastDownloadInteractionAt < DOWNLOAD_GESTURE_VALIDITY_MS
  );
}

function lockExternalOverlayElement(el: HTMLElement): void {
  try {
    el.style.setProperty('pointer-events', 'none', 'important');
    el.style.setProperty('width', '0px', 'important');
    el.style.setProperty('height', '0px', 'important');
    el.style.setProperty('overflow', 'hidden', 'important');
    el.style.setProperty('opacity', '0', 'important');
    el.setAttribute('aria-hidden', 'true');
    el.tabIndex = -1;
  } catch {
    // ignore
  }
}

function closeAdGate(): void {
  adGateOpen = false;
  if (gateCloseTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(gateCloseTimer);
    gateCloseTimer = null;
  }
  if (postFireCloseTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(postFireCloseTimer);
    postFireCloseTimer = null;
  }
}

function schedulePostFireClose(delayMs = 350): void {
  if (typeof window === 'undefined') return;
  if (postFireCloseTimer !== null) {
    window.clearTimeout(postFireCloseTimer);
  }
  postFireCloseTimer = window.setTimeout(() => {
    closeAdGate();
  }, delayMs);
}

function openSingleAdGate(): void {
  if (typeof window === 'undefined' || scriptFailed) return;

  adSessionId += 1;
  tabOpenedSessionId = -1;
  lastDownloadInteractionAt = Date.now();
  adGateOpen = true;

  if (gateCloseTimer !== null) {
    window.clearTimeout(gateCloseTimer);
  }
  if (postFireCloseTimer !== null) {
    window.clearTimeout(postFireCloseTimer);
    postFireCloseTimer = null;
  }

  const windowMs = scriptLoaded ? DOWNLOAD_GESTURE_VALIDITY_MS : PENDING_SCRIPT_AD_GATE_WINDOW_MS;
  gateCloseTimer = window.setTimeout(() => {
    closeAdGate();
  }, windowMs);
}

/**
 * Installs strict Download-button-scoped guards ONCE on mount so clicking anywhere else
 * on the website screen can NEVER open an ad, while tapping the Download button triggers
 * at most 1 new tab cleanly without disturbing the original downloader tab.
 */
export function initFullPageAdOnce(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (isGuardsInstalled) return;
  isGuardsInstalled = true;

  const origWindowOpen = window.open.bind(window);
  const rawWindowOpen = window.open;

  const openSingleAdTab = (
    nativeOpenFn: (url?: string | URL, target?: string, features?: string) => WindowProxy | null,
    url?: string | URL,
    target?: string,
    features?: string
  ): WindowProxy | null => {
    if (!adGateOpen || !hasRecentDownloadInteraction() || tabOpenedSessionId === adSessionId) {
      return null;
    }

    tabOpenedSessionId = adSessionId;
    adGateOpen = false;
    if (gateCloseTimer !== null) {
      window.clearTimeout(gateCloseTimer);
      gateCloseTimer = null;
    }

    const safeTarget =
      !target || target === '_self' || target === '_top' || target === '_parent'
        ? '_blank'
        : target;

    try {
      return nativeOpenFn(url, safeTarget, features);
    } catch {
      return null;
    }
  };

  window.open = preserveNativeMetadata(function (
    url?: string | URL,
    target?: string,
    features?: string
  ): WindowProxy | null {
    if (isFromAppSource()) {
      return origWindowOpen(url, target, features);
    }
    return openSingleAdTab(origWindowOpen, url, target, features);
  }, rawWindowOpen);

  // Guard programmatic anchor.click() calls made by ad scripts outside an active Download click
  const anchorProto = typeof HTMLAnchorElement !== 'undefined' ? HTMLAnchorElement.prototype : null;
  const origAnchorClick = anchorProto?.click;
  if (anchorProto && origAnchorClick) {
    anchorProto.click = preserveNativeMetadata(function (this: HTMLAnchorElement) {
      if (isFromAppSource()) {
        return origAnchorClick.call(this);
      }
      if (!adGateOpen || !hasRecentDownloadInteraction() || tabOpenedSessionId === adSessionId) {
        return;
      }
      tabOpenedSessionId = adSessionId;
      adGateOpen = false;
      if (!this.target || this.target === '_self' || this.target === '_top' || this.target === '_parent') {
        this.target = '_blank';
      }
      this.rel = this.rel ? `${this.rel} noopener` : 'noopener';
      return origAnchorClick.call(this);
    }, origAnchorClick);
  }

  // Wrap addEventListener/removeEventListener across prototype (and target fallbacks)
  const makeGatedAdder = (
    origAdd: (
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions
    ) => void,
    rawAdd: Function
  ) => {
    return preserveNativeMetadata(function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions
    ) {
      if (!listener) return;

      const normalizedType = typeof type === 'string' ? type.toLowerCase() : '';
      if (!INTERACTIVE_EVENT_TYPES.has(normalizedType) || isFromAppSource()) {
        return origAdd.call(this, type, listener, options);
      }

      const boundTarget = this;
      let gatedCallback = listenerWrapperMap.get(listener);
      if (!gatedCallback) {
        gatedCallback = (event: Event) => {
          // Strict rule: NEVER trigger on global/screen clicks unless target is the Download button!
          if (
            !adGateOpen ||
            tabOpenedSessionId === adSessionId ||
            !isEventFromDownloadButton(event)
          ) {
            return;
          }

          if (
            scriptLoaded &&
            (event.type === 'click' || event.type === 'touchend' || event.type === 'mouseup')
          ) {
            schedulePostFireClose(350);
          }

          activeThirdPartyCallbackDepth += 1;
          try {
            if (typeof listener === 'function') {
              listener.call(boundTarget, event);
            } else if (typeof listener.handleEvent === 'function') {
              listener.handleEvent(event);
            }
          } catch {
            // Never let ad errors affect the downloader
          } finally {
            activeThirdPartyCallbackDepth -= 1;
          }
        };
        listenerWrapperMap.set(listener, gatedCallback);
      }

      activeThirdPartyListenerCount += 1;

      // Convert capture-phase listeners to bubble-phase so Download button press/click runs first
      let safeOptions: boolean | AddEventListenerOptions | undefined = options;
      if (options === true) {
        safeOptions = false;
      } else if (options && typeof options === 'object' && options.capture) {
        safeOptions = { ...options, capture: false };
      }

      return origAdd.call(this, type, gatedCallback, safeOptions);
    }, rawAdd);
  };

  const makeGatedRemover = (
    origRemove: (
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | EventListenerOptions
    ) => void,
    rawRemove: Function
  ) => {
    return preserveNativeMetadata(function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | EventListenerOptions
    ) {
      if (!listener) return;
      const mapped = listenerWrapperMap.get(listener);
      if (mapped) {
        activeThirdPartyListenerCount = Math.max(0, activeThirdPartyListenerCount - 1);
        let safeOptions: boolean | EventListenerOptions | undefined = options;
        if (options === true) {
          safeOptions = false;
        } else if (options && typeof options === 'object' && options.capture) {
          safeOptions = { ...options, capture: false };
        }
        origRemove.call(this, type, mapped, safeOptions);
        return;
      }
      return origRemove.call(this, type, listener, options);
    }, rawRemove);
  };

  const etProto = typeof EventTarget !== 'undefined' ? EventTarget.prototype : null;
  const origProtoAdd = etProto?.addEventListener;
  const origProtoRemove = etProto?.removeEventListener;

  const patchedTargets: Array<{
    obj: any;
    origAdd: any;
    origRemove: any;
  }> = [];

  if (etProto && origProtoAdd && origProtoRemove) {
    etProto.addEventListener = makeGatedAdder(origProtoAdd, origProtoAdd);
    etProto.removeEventListener = makeGatedRemover(origProtoRemove, origProtoRemove);
  }

  for (const target of [window, document, document.documentElement, document.body]) {
    if (!target) continue;
    const hasOwnAdd = Object.prototype.hasOwnProperty.call(target, 'addEventListener');
    const hasOwnRemove = Object.prototype.hasOwnProperty.call(target, 'removeEventListener');
    if (!etProto || hasOwnAdd || hasOwnRemove) {
      const origAdd = target.addEventListener;
      const origRemove = target.removeEventListener;
      patchedTargets.push({ obj: target, origAdd, origRemove });
      target.addEventListener = makeGatedAdder(origAdd, origAdd) as typeof target.addEventListener;
      target.removeEventListener = makeGatedRemover(origRemove, origRemove) as typeof target.removeEventListener;
    }
  }

  // Guard inline handler properties (document.onclick / window.onclick / document.onmousedown / etc.)
  const restoredPropertyDescriptors: Array<{ obj: object; prop: string; desc: PropertyDescriptor | undefined }> = [];
  const wrapInlineEventProp = (obj: object, prop: string) => {
    try {
      const desc = Object.getOwnPropertyDescriptor(obj, prop) ??
        (typeof Document !== 'undefined' && obj === document
          ? Object.getOwnPropertyDescriptor(Document.prototype, prop)
          : undefined) ??
        (typeof HTMLElement !== 'undefined' && obj === document.body
          ? Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop)
          : undefined);

      if (desc && desc.configurable === false) return;
      let storedHandler: ((this: GlobalEventHandlers, ev: Event) => unknown) | null = null;
      restoredPropertyDescriptors.push({ obj, prop, desc });

      Object.defineProperty(obj, prop, {
        configurable: true,
        enumerable: true,
        get() {
          return storedHandler;
        },
        set(fn: ((this: GlobalEventHandlers, ev: Event) => unknown) | null) {
          storedHandler = fn;
          if (desc?.set) {
            if (typeof fn !== 'function') {
              desc.set.call(this, fn);
            } else {
              desc.set.call(this, function (this: GlobalEventHandlers, ev: Event) {
                if (!adGateOpen || tabOpenedSessionId === adSessionId || !isEventFromDownloadButton(ev)) {
                  return;
                }
                return fn.call(this, ev);
              });
            }
          }
        },
      });
    } catch {
      // ignore if environment disallows redefining
    }
  };

  for (const prop of ['onclick', 'onmousedown', 'onmouseup', 'ontouchstart', 'ontouchend', 'onpointerdown', 'onpointerup']) {
    wrapInlineEventProp(document, prop);
    wrapInlineEventProp(window, prop);
    if (document.body) wrapInlineEventProp(document.body, prop);
  }

  // Neutralize any invisible overlay divs/anchors/iframes added outside #root so tapping screen never hits them
  const initialBodyChildren = new Set<Element>(Array.from(document.body.children));
  let observer: MutationObserver | null = null;
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (
            node instanceof HTMLElement &&
            node.id !== 'root' &&
            node.id !== POPUNDER_SCRIPT_ID &&
            !initialBodyChildren.has(node)
          ) {
            const tag = node.tagName.toUpperCase();
            if (tag !== 'SCRIPT' && tag !== 'STYLE' && tag !== 'LINK') {
              managedOverlayElements.add(node);
              lockExternalOverlayElement(node);

              if (tag === 'IFRAME') {
                try {
                  const frameWin = (node as HTMLIFrameElement).contentWindow;
                  if (frameWin && typeof frameWin.open === 'function') {
                    const origFrameOpen = frameWin.open.bind(frameWin);
                    frameWin.open = preserveNativeMetadata(function (
                      url?: string | URL,
                      target?: string,
                      features?: string
                    ): WindowProxy | null {
                      return openSingleAdTab(origFrameOpen, url, target, features);
                    }, origFrameOpen);
                  }
                } catch {
                  // cross-origin iframe
                }
              }
            }
          }
        });
      }
    });
    observer.observe(document.body, { childList: true });
  }

  restoreRuntimePatches = () => {
    try {
      window.open = origWindowOpen;
      if (anchorProto && origAnchorClick) {
        anchorProto.click = origAnchorClick;
      }
      if (etProto && origProtoAdd && origProtoRemove) {
        etProto.addEventListener = origProtoAdd;
        etProto.removeEventListener = origProtoRemove;
      }
      for (const entry of patchedTargets) {
        entry.obj.addEventListener = entry.origAdd;
        entry.obj.removeEventListener = entry.origRemove;
      }
      for (const item of restoredPropertyDescriptors) {
        if (item.desc) {
          Object.defineProperty(item.obj, item.prop, item.desc);
        } else {
          delete (item.obj as Record<string, unknown>)[item.prop];
        }
      }
      observer?.disconnect();
    } catch {
      // ignore
    }
  };

  // Preload singleton script once so it is armed specifically for Download button clicks
  ensureAdScriptInjected(false);
}

function ensureAdScriptInjected(allowRefreshIfSelfRemoved: boolean): void {
  if (typeof document === 'undefined' || scriptFailed) return;

  const existing = document.getElementById(POPUNDER_SCRIPT_ID);
  if (existing) {
    if (!allowRefreshIfSelfRemoved || !scriptLoaded || activeThirdPartyListenerCount > 0) {
      return;
    }
    existing.remove();
    scriptLoaded = false;
  }

  try {
    const script = document.createElement('script');
    script.id = POPUNDER_SCRIPT_ID;
    script.setAttribute('data-cfasync', 'false');
    script.src = FULLPAGE_AD_SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      scriptLoaded = true;
    };
    script.onerror = () => {
      scriptFailed = true;
      closeAdGate();
    };
    (document.head || document.body || document.documentElement).appendChild(script);
  } catch {
    scriptFailed = true;
    closeAdGate();
  }
}

/**
 * Called specifically on Download button pointerdown/touchstart BEFORE click/mousedown bubble,
 * opening the gate strictly for clicks originating from [data-download-trigger="true"].
 */
export function prepareDownloadAdGate(): boolean {
  initFullPageAdOnce();
  const nowMs = Date.now();
  if (nowMs - lastPreparedTimestamp < 500) {
    return adGateOpen;
  }
  lastPreparedTimestamp = nowMs;

  const current = loadDownloadAdState();
  const evaluation = evaluateDownloadAdTrigger(current, nowMs, lastTriggerTimestamp);
  if (evaluation.shouldTrigger && !scriptFailed) {
    openSingleAdGate();
    ensureAdScriptInjected(evaluation.reason === 'frequency-reached');
    return true;
  }
  return false;
}

export function triggerDownloadAdIfEligible(): AdTriggerOutcome {
  initFullPageAdOnce();

  const nowMs = Date.now();
  const current = loadDownloadAdState();
  const evaluation = evaluateDownloadAdTrigger(current, nowMs, lastTriggerTimestamp);
  saveDownloadAdState(evaluation.nextState);

  if (evaluation.shouldTrigger) {
    lastTriggerTimestamp = nowMs;
    if (!adGateOpen) {
      openSingleAdGate();
    } else {
      lastDownloadInteractionAt = nowMs;
    }
    ensureAdScriptInjected(evaluation.reason === 'frequency-reached');
  } else {
    closeAdGate();
  }

  return {
    triggered: evaluation.shouldTrigger,
    reason: evaluation.reason,
    state: evaluation.nextState,
  };
}

export function resetDownloadAdRuntimeForTests(): void {
  closeAdGate();
  if (restoreRuntimePatches) {
    restoreRuntimePatches();
    restoreRuntimePatches = null;
  }
  if (typeof document !== 'undefined') {
    document.getElementById(POPUNDER_SCRIPT_ID)?.remove();
  }
  managedOverlayElements.clear();
  isGuardsInstalled = false;
  scriptLoaded = false;
  scriptFailed = false;
  activeThirdPartyListenerCount = 0;
  activeThirdPartyCallbackDepth = 0;
  inMemoryFallbackState = null;
  lastTriggerTimestamp = 0;
  lastPreparedTimestamp = 0;
  lastDownloadInteractionAt = 0;
  adSessionId = 0;
  tabOpenedSessionId = -1;
}
