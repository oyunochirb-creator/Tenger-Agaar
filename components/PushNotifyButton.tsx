'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, Loader2 } from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface PushNotifyButtonProps {
  variant?: 'desktop' | 'mobile';
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iOsUa = /iPad|iPhone|iPod/i.test(ua);
  const iPadOs =
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  return iOsUa || iPadOs;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  );
}

export function PushNotifyButton({ variant = 'desktop' }: PushNotifyButtonProps) {
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function checkExistingSub() {
      if (
        typeof window === 'undefined' ||
        !('serviceWorker' in navigator) ||
        !('PushManager' in window)
      ) {
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js');
        if (!reg) return;
        const sub = await reg.pushManager.getSubscription();
        if (active && sub) {
          setSubscribed(true);
        }
      } catch {
        // Silent check on mount
      }
    }
    checkExistingSub();
    return () => {
      active = false;
    };
  }, []);

  const handleToggle = useCallback(async () => {
    setFeedback(null);

    if (typeof window === 'undefined') return;

    if (isIosDevice() && !isStandaloneMode()) {
      setFeedback('Эхлээд апп-аа нүүрэндээ нэмээрэй');
      return;
    }

    if (
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      setFeedback('Энэ хөтөч мэдэгдэл дэмжихгүй байна.');
      return;
    }

    setLoading(true);
    try {
      // Unsubscribe only when already active (per requirement: no Firestore delete)
      if (subscribed) {
        const existingReg = await navigator.serviceWorker.getRegistration('/sw.js');
        const existingSub = existingReg
          ? await existingReg.pushManager.getSubscription()
          : null;
        if (existingSub) {
          await existingSub.unsubscribe();
        }
        setSubscribed(false);
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setFeedback('Мэдэгдлийн зөвшөөрөл өгөөгүй байна.');
        return;
      }

      const keyRes = await fetch('/api/push-key', { cache: 'no-store' });
      if (!keyRes.ok) {
        if (keyRes.status === 503) {
          setFeedback('Мэдэгдлийн үйлчилгээ одоогоор тохируулаагүй байна.');
          return;
        }
        setFeedback('Мэдэгдлийн түлхүүр авч чадсангүй.');
        return;
      }

      const keyData = (await keyRes.json()) as { publicKey?: unknown };
      const publicKey =
        typeof keyData.publicKey === 'string' ? keyData.publicKey.trim() : '';
      if (!publicKey) {
        setFeedback('Мэдэгдлийн түлхүүр хоосон байна.');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const subJson = subscription.toJSON();
      const endpoint = subJson.endpoint || '';
      const p256dh = subJson.keys?.p256dh || '';
      const auth = subJson.keys?.auth || '';

      if (!endpoint || !p256dh || !auth) {
        setFeedback('Мэдэгдлийн бүртгэлийн мэдээлэл дутуу байна.');
        return;
      }

      const docId = await sha256Hex(endpoint);
      const subRef = doc(db, 'pushSubs', docId);
      const existingSnap = await getDoc(subRef);

      if (!existingSnap.exists()) {
        await setDoc(subRef, {
          endpoint,
          p256dh,
          auth,
          createdAt: serverTimestamp(),
        });
      }

      setSubscribed(true);
    } catch {
      setFeedback('Мэдэгдэл идэвхжүүлэхэд алдаа гарлаа. Дахин оролдоно уу.');
    } finally {
      setLoading(false);
    }
  }, [subscribed]);

  const label = subscribed ? 'Мэдэгдэл асаалттай ✓' : 'Мэдэгдэл авах';

  if (variant === 'mobile') {
    return (
      <div className="md:hidden w-full bg-surface-container-low/80 dark:bg-slate-900/80 border-b border-outline-variant/20 dark:border-slate-800 px-3 py-1.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleToggle}
            disabled={loading}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
              subscribed
                ? 'bg-emerald-600/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                : 'bg-primary text-on-primary shadow-sm hover:opacity-95'
            }`}
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : subscribed ? (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{label}</span>
          </button>
          {feedback && (
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 leading-tight text-right">
              {feedback}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-end shrink-0">
      <button
        type="button"
        onClick={handleToggle}
        disabled={loading}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          subscribed
            ? 'bg-emerald-600/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/20'
            : 'bg-surface-container-low dark:bg-slate-900 text-on-surface dark:text-slate-100 border border-outline-variant/40 dark:border-slate-800 hover:bg-surface-container dark:hover:bg-slate-800'
        }`}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
        ) : subscribed ? (
          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
      {feedback && (
        <div
          role="status"
          className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-lg bg-amber-50 dark:bg-amber-950/95 border border-amber-300/60 dark:border-amber-700/60 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-200 shadow-md"
        >
          {feedback}
        </div>
      )}
    </div>
  );
}
