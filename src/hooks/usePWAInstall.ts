import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Returns true when running inside a native Capacitor (Android/iOS) wrapper
 * or an Android WebView serving bundled app assets.
 */
export function isRunningInNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as Window & {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  };
  if (win.Capacitor?.isNativePlatform?.()) return true;
  const capPlatform = win.Capacitor?.getPlatform?.();
  if (capPlatform === 'android' || capPlatform === 'ios') return true;
  const proto = window.location?.protocol || '';
  if (proto === 'capacitor:' || proto === 'ionic:') return true;
  const ref = typeof document !== 'undefined' ? document.referrer || '' : '';
  if (ref.startsWith('android-app://')) return true;
  const host = window.location?.hostname || '';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (host === 'localhost' && /; wv\)|\bAndroid\b.*\bVersion\/\d+/i.test(ua)) return true;
  return false;
}

function detectIsInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  if (isRunningInNativeApp()) return true;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches ||
      window.matchMedia?.('(display-mode: minimal-ui)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectIsInstalled());
  const [isIOS, setIsIOS] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const installed = detectIsInstalled();
    setIsInstalled(installed);

    const ua = navigator.userAgent || '';
    const ios =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOS(ios && !installed);

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      if (detectIsInstalled()) {
        setIsInstalled(true);
        return;
      }
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt || isInstalled) return 'unavailable';
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
    return outcome;
  };

  return {
    canInstall: !isInstalled && Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isOnline,
    install,
  };
}
