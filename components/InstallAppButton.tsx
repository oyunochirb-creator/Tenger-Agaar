'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import type { LangCode } from '@/lib/weather-data';

interface InstallAppButtonProps {
  variant?: 'desktop' | 'mobile';
  lang?: LangCode;
}

export function InstallAppButton({
  variant = 'desktop',
  lang = 'mn',
}: InstallAppButtonProps) {
  const { canPrompt, isInstalled, isIosSafari, promptInstall } = usePwaInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  // Hide completely if already installed (standalone mode)
  if (isInstalled) {
    return null;
  }

  // Show only when Chromium install prompt is ready OR on iPhone/iPad Safari
  if (!canPrompt && !isIosSafari) {
    return null;
  }

  const label = lang === 'mn' ? 'Апп суулгах' : 'Install';

  const handleClick = () => {
    if (canPrompt) {
      void promptInstall();
      return;
    }
    setShowIosGuide(true);
  };

  return (
    <>
      {variant === 'mobile' ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label={label}
          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg bg-primary text-on-primary text-[11px] font-semibold whitespace-nowrap shrink-0 shadow-sm active:scale-95 transition-transform cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-on-primary hover:bg-primary-container text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </button>
      )}

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/30 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Image
                  src="/icon-512.png"
                  alt="Агаар"
                  width={44}
                  height={44}
                  className="w-11 h-11 rounded-xl shrink-0 border border-outline-variant/25"
                />
                <div className="min-w-0">
                  <h3
                    id="ios-install-title"
                    className="text-sm font-bold text-on-surface dark:text-slate-100 leading-snug"
                  >
                    {lang === 'mn'
                      ? 'iPhone дээр суулгах'
                      : 'Install on iPhone / iPad'}
                  </h3>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400">
                    {lang === 'mn'
                      ? '2 энгийн алхмаар нүүрэндээ нэмээрэй'
                      : 'Add to your Home Screen in 2 steps'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label={lang === 'mn' ? 'Хаах' : 'Close'}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-on-surface dark:text-slate-200">
              <li className="flex items-center gap-3 p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 border border-outline-variant/20 dark:border-slate-700">
                <div className="w-10 h-10 rounded-xl bg-primary-fixed dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
                  <Share className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 leading-relaxed">
                  <span className="font-bold block">
                    {lang === 'mn' ? '1. Share товч дарна' : '1. Tap Share'}
                  </span>
                  <span className="text-on-surface-variant dark:text-slate-400">
                    {lang === 'mn'
                      ? 'Safari хөтчийн доод цэсэн дэх хуваалцах товч дээр дарна.'
                      : 'In the Safari toolbar at the bottom of the screen.'}
                  </span>
                </div>
              </li>

              <li className="flex items-center gap-3 p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 border border-outline-variant/20 dark:border-slate-700">
                <div className="w-10 h-10 rounded-xl bg-primary-fixed dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
                  <PlusSquare className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 leading-relaxed">
                  <span className="font-bold block">
                    {lang === 'mn'
                      ? '2. Add to Home Screen'
                      : '2. Add to Home Screen'}
                  </span>
                  <span className="text-on-surface-variant dark:text-slate-400">
                    {lang === 'mn'
                      ? 'Цэсийг доош гүйлгээд «Нүүр дэлгэцэнд нэмэх» → «Add» дарна.'
                      : 'Scroll down, choose Add to Home Screen, then tap Add.'}
                  </span>
                </div>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container cursor-pointer transition-colors"
            >
              {lang === 'mn' ? 'Ойлголоо' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
