import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Package, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal]);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') return;
    }
    setShowModal(true);
  };

  const handleCopyUrl = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: user can select text directly
    }
  };

  // In compact mode, hide completely when already running as a standalone installed app
  if (variant === 'compact' && isInstalled) {
    return null;
  }

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[36px] rounded-lg bg-[#181818] hover:bg-[#242424] border border-white/[0.12] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#FF0033]" />
          <span>{isInstallable ? 'Install App' : 'Android App / APK'}</span>
        </button>
      ) : (
        <section className="rounded-2xl bg-[#121212] border border-white/[0.08] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-[#FF0033]">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Android App &amp; APK Packaging</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              Install Rixton Music on Android or Package as an APK
            </h2>
            <p className="text-xs sm:text-sm text-[#AAAAAA] leading-relaxed">
              {isInstalled
                ? 'Rixton Music is running as an installed standalone app on this device. Need a shareable .apk file for another Android tablet? Open the APK guide below.'
                : 'Install directly onto your Android home screen for full-screen, offline-ready drumming—or wrap your published app URL into a downloadable .apk file via PWABuilder.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-full bg-[#FF0033] hover:bg-[#FF1A47] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>{isInstallable ? 'Install on Device' : 'Install on Android'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Package className="w-4 h-4" />
              <span>Export .APK Guide</span>
            </button>
          </div>
        </section>
      )}

      {/* Install & APK Packaging Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-apk-modal-title"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#121212] border border-white/[0.12] p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#FF0033]">Android &amp; Mobile App</p>
                <h3
                  id="pwa-apk-modal-title"
                  className="font-display text-xl font-bold text-white"
                >
                  Install Rixton Music or Build an APK
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="min-w-[36px] min-h-[36px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-[#AAAAAA] hover:text-white transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Option 1: Direct Android Install */}
            <div className="rounded-xl bg-[#1A1A1A] border border-white/[0.08] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Smartphone className="w-4 h-4 text-[#FF0033] shrink-0" />
                <span>Option 1: Instant Android App Install (Recommended)</span>
              </div>
              {isInstallable ? (
                <div className="space-y-3">
                  <p className="text-xs text-[#AAAAAA] leading-relaxed">
                    Your browser supports one-tap installation. Rixton Music will open full-screen with its own launcher icon and offline drum sounds.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      void promptInstall();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-full bg-[#FF0033] hover:bg-[#FF1A47] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install Now</span>
                  </button>
                </div>
              ) : isIOS ? (
                <ol className="text-xs text-[#CCCCCC] space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>
                    Open this app in <strong className="text-white">Safari</strong>.
                  </li>
                  <li>
                    Tap the <Share className="inline w-3.5 h-3.5 mx-0.5 text-white" />{' '}
                    <strong className="text-white">Share</strong> button at the bottom of the screen.
                  </li>
                  <li>
                    Tap <strong className="text-white">Add to Home Screen</strong>, then tap{' '}
                    <strong className="text-white">Add</strong>.
                  </li>
                </ol>
              ) : (
                <ol className="text-xs text-[#CCCCCC] space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>
                    Open this app URL in <strong className="text-white">Chrome on Android</strong>.
                  </li>
                  <li>
                    Tap the <strong className="text-white">Install App</strong> prompt, or tap Chrome&apos;s{' '}
                    <strong className="text-white">⋮ menu → Add to Home screen → Install</strong>.
                  </li>
                  <li>
                    Launch <strong className="text-white">Rixton Music</strong> full-screen from your home screen—no Play Store required.
                  </li>
                </ol>
              )}
            </div>

            {/* Option 2: Downloadable APK via PWABuilder */}
            <div className="rounded-xl bg-[#1A1A1A] border border-white/[0.08] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Package className="w-4 h-4 text-[#FF0033] shrink-0" />
                <span>Option 2: Generate a Downloadable .APK File</span>
              </div>
              <p className="text-xs text-[#AAAAAA] leading-relaxed">
                This app includes a complete Android Web App Manifest, adaptive icons, and an offline Service Worker—everything needed to generate a signed Android <code className="text-white">.apk</code> in one minute:
              </p>
              <ol className="text-xs text-[#CCCCCC] space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>
                  Publish or open your live app URL (copy below).
                </li>
                <li>
                  Go to <strong className="text-white">pwabuilder.com</strong> and paste the URL.
                </li>
                <li>
                  Click <strong className="text-white">Package for Stores → Android → Download</strong> to get your ready-to-install <code className="text-white">.apk</code> file.
                </li>
              </ol>

              {appUrl && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    id="pwa-app-url"
                    name="app-url"
                    type="text"
                    readOnly
                    value={appUrl}
                    aria-label="Current app URL"
                    className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#0B0B0B] border border-white/[0.1] text-xs font-mono text-[#CCCCCC] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg bg-white/[0.09] hover:bg-white/[0.16] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
