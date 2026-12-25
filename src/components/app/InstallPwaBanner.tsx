import { useEffect, useState } from 'react';
import { DeviceMobile, DownloadSimple, Export, X } from '@phosphor-icons/react';

const DISMISS_STORAGE_KEY = 'confeita_pwa_banner_dismissed_v1';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua);
  const webkit = /WebKit/.test(ua);
  const notCriOS = !/CriOS|FxiOS|EdgiOS/.test(ua);
  return ios && webkit && notCriOS;
}

function isDismissedPersisted(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function InstallPwaBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() =>
    isDismissedPersisted()
  );
  const [standalone, setStandalone] = useState<boolean>(() =>
    isRunningStandalone()
  );
  const [iosHint, setIosHint] = useState<boolean>(() => isIosSafari());

  useEffect(() => {
    setStandalone(isRunningStandalone());
    setIosHint(isIosSafari());

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (standalone || dismissed) return null;
  if (!deferredPrompt && !iosHint) return null;

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Ignore storage failures
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setStandalone(true);
      }
    } catch {
      // Ignore user cancellation
    } finally {
      setDeferredPrompt(null);
    }
  }

  return (
    <div
      data-testid="pwa-install-banner"
      className="lg:hidden rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-3.5 flex items-start gap-3"
    >
      <div className="w-9 h-9 rounded-[10px] bg-[#FDF0F3] text-[#C92A4F] flex items-center justify-center shrink-0 mt-0.5">
        <DeviceMobile className="w-4 h-4" weight="duotone" aria-hidden="true" />
      </div>

      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-bold text-[#1F1714] leading-snug">
            Coloque o Confeita na tela inicial
          </p>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dispensar aviso de instalação"
            className="w-7 h-7 -mt-1 -mr-1 rounded-[10px] text-[#887B73] hover:text-[#1F1714] hover:bg-[#F5F0E8] active:scale-[0.98] flex items-center justify-center cursor-pointer shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <X className="w-3.5 h-3.5" weight="bold" />
          </button>
        </div>

        {deferredPrompt ? (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#5C504A]">
              Abra sua agenda em 1 toque, como um app.
            </p>
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="min-h-[36px] px-3 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            >
              <DownloadSimple className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
              <span>Instalar</span>
            </button>
          </div>
        ) : (
          <p className="text-xs font-medium text-[#5C504A] leading-relaxed">
            No Safari, toque em{' '}
            <Export className="w-3.5 h-3.5 inline-block -mt-0.5 text-[#1F1714]" aria-hidden="true" />{' '}
            <strong className="text-[#1F1714]">Compartilhar</strong> e depois em{' '}
            <strong className="text-[#1F1714]">“Adicionar à Tela de Início”</strong>.
          </p>
        )}
      </div>
    </div>
  );
}
