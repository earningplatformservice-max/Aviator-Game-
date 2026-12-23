import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card' | 'banner';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Hide completely when already running as an installed standalone app
  if (isInstalled || (variant === 'banner' && dismissed)) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  // In header, only show when directly installable or on iOS to keep narrow mobile headers clean
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'banner' ? (
        <div className="w-full bg-[#111114] border-b border-[#2A2A32] px-2.5 sm:px-5 h-11 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Close download bar"
              className="w-6 h-6 rounded-md hover:bg-white/10 flex items-center justify-center text-neutral-400 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <img
              src="/pwa-192x192.png"
              alt="AeroPulse"
              className="w-7 h-7 rounded-lg object-cover ring-1 ring-[#F5B942]/45 shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="text-xs font-bold text-white truncate">
                AeroPulse App
              </div>
              <div className="text-[10px] text-neutral-400 truncate">
                Download for fast full-screen play
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClick}
            className="h-8 px-3 sm:px-3.5 rounded-lg bg-gradient-to-r from-[#28B800] to-[#34D300] hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_0_12px_rgba(40,184,0,0.3)] transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download now</span>
          </button>
        </div>
      ) : variant === 'card' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full h-12 px-4 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:brightness-110 border border-sky-400/35 text-white flex items-center justify-between gap-3 cursor-pointer transition-all shadow-[0_4px_16px_rgba(37,99,235,0.28)]"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt=""
              className="w-7 h-7 rounded-lg object-cover shrink-0 ring-1 ring-white/20"
            />
            <span className="text-left min-w-0">
              <span className="block text-xs font-bold leading-tight">
                Install Aviator App
              </span>
              <span className="block text-[10px] text-sky-100/85 truncate">
                {isInstallable
                  ? 'Tap to install directly on your phone'
                  : isIOS
                  ? 'Add to iPhone / iPad Home Screen'
                  : 'Install shortcut on Home Screen'}
              </span>
            </span>
          </span>
          <Download className="w-4 h-4 shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Install Aviator App"
          title="Install Aviator App"
          className="h-8 px-2 sm:px-2.5 rounded-full bg-[#1C2336] border border-sky-500/45 hover:border-sky-400 text-sky-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">App</span>
        </button>
      )}

      {showGuide && (
        <div
          onClick={() => setShowGuide(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#18171E] border border-white/15 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Aviator App"
                  className="w-11 h-11 rounded-xl object-cover ring-1 ring-[#E5092F]/50"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Install Aviator App
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    {isIOS ? 'iPhone / iPad Safari' : 'Android / Chrome / Edge'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="w-7 h-7 rounded-lg bg-[#26252F] flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-neutral-200 space-y-2 leading-relaxed list-decimal list-inside">
                <li>
                  Safari browser mein niche <strong>Share</strong> icon par tap
                  karen.
                </li>
                <li>
                  Scroll karke <strong>Add to Home Screen</strong> select karen.
                </li>
                <li>
                  Upar <strong>Add</strong> dabate hi Aviator App home screen
                  par aa jayegi.
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-neutral-200 space-y-2 leading-relaxed list-decimal list-inside">
                <li>
                  Browser ke top-right <strong>⋮ Menu</strong> icon par tap
                  karen.
                </li>
                <li>
                  <strong>Install App</strong> ya{' '}
                  <strong>Add to Home Screen</strong> select karen.
                </li>
                <li>
                  Confirm karein — app full-screen icon ke sath mobile par save
                  ho jayegi.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-10 rounded-xl bg-[#E5092F] hover:bg-[#C8082A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
