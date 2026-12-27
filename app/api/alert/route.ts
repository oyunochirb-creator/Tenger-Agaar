import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { sendNotification } from 'web-push';
import { db } from '@/lib/firebase';
import { getAirDataPayload } from '@/lib/air-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

const ALLOWED_PUSH_ENDPOINT_PREFIXES = [
  'https://fcm.googleapis.com/',
  'https://web.push.apple.com/',
  'https://updates.push.services.mozilla.com/',
];

function isAllowedPushEndpoint(endpoint: string): boolean {
  if (ALLOWED_PUSH_ENDPOINT_PREFIXES.some((prefix) => endpoint.startsWith(prefix))) {
    return true;
  }
  return /^https:\/\/[a-zA-Z0-9-]+\.notify\.windows\.com\//.test(endpoint);
}

function isAuthorized(providedKey: string, expectedSecret: string): boolean {
  if (!expectedSecret || !providedKey) {
    return false;
  }
  const a = Buffer.from(providedKey, 'utf8');
  const b = Buffer.from(expectedSecret, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

function buildAlertCopy(avgAqi: number, levelLabel: string, isTest: boolean) {
  const prefix = isTest ? 'Туршилт · ' : '';
  const title = `${prefix}УБ-ын агаар ${avgAqi} · ${levelLabel}`;

  let body: string;
  if (avgAqi > 300) {
    body =
      '«Зүгээр» гэж бүү бодоорой: амьсгал боогдож, зүрхний өвчин сэдэрч болзошгүй. Гадаа бүү гар, цонхоо хаа.';
  } else if (avgAqi > 200) {
    body =
      'Нарийн тоос цусанд нэвтэрч, зүрх, уушгинд хортой. Хүүхдээ гадаа бүү гарга. Гарах бол N95 маск заавал.';
  } else if (avgAqi > 150) {
    body =
      'Утаа уушгинд гүн орж, ханиалгуулж, толгой өвтгөнө. N95 маск зүүж, цонхоо хаагаарай.';
  } else {
    body =
      'Агаар аюултай түвшинд хүрээгүй байна. Муудвал танд шууд мэдэгдэнэ.';
  }

  return { title, body };
}

function resolveVapidSubject(req: NextRequest): string {
  const envUrl = process.env.APP_URL?.trim() || '';
  if (envUrl.startsWith('https://')) {
    return envUrl.replace(/\/$/, '');
  }
  const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  const cleanHost = forwardedHost.split(',')[0].trim();
  if (cleanHost && /^[a-zA-Z0-9.:-]+$/.test(cleanHost) && !cleanHost.startsWith('localhost') && !cleanHost.startsWith('127.0.0.1')) {
    return `https://${cleanHost}`;
  }
  return 'https://tenger.app';
}

export async function GET(req: NextRequest) {
  const expectedSecret = process.env.ALERT_SECRET?.trim() || '';
  const providedKey = req.nextUrl.searchParams.get('key')?.trim() || '';

  if (!isAuthorized(providedKey, expectedSecret)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const isTest = req.nextUrl.searchParams.get('test') === '1';

  const air = await getAirDataPayload();
  const avgAqi = Math.round(air.avgAqi);
  const levelLabel = air.levelMn || air.level;

  if (!isTest && avgAqi < 151) {
    return NextResponse.json(
      { sent: 0, failed: 0, skipped: 'AQI бага' },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || '';
  if (!publicKey || !privateKey) {
    return NextResponse.json(
      { error: 'VAPID түлхүүрүүд тохируулаагүй байна.' },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const subject = resolveVapidSubject(req);
  const { title, body } = buildAlertCopy(avgAqi, levelLabel, isTest);
  const payload = JSON.stringify({
    title,
    body,
    url: '/',
  });

  const subsSnap = await getDocs(query(collection(db, 'pushSubs'), limit(1000)));
  const tasks: Array<Promise<unknown>> = [];

  subsSnap.forEach((docSnap) => {
    const data = docSnap.data() as {
      endpoint?: unknown;
      p256dh?: unknown;
      auth?: unknown;
    };
    const endpoint = typeof data.endpoint === 'string' ? data.endpoint : '';
    const p256dh = typeof data.p256dh === 'string' ? data.p256dh : '';
    const auth = typeof data.auth === 'string' ? data.auth : '';

    if (!endpoint || !p256dh || !auth || !isAllowedPushEndpoint(endpoint)) {
      return;
    }

    tasks.push(
      sendNotification(
        {
          endpoint,
          keys: { p256dh, auth },
        },
        payload,
        {
          vapidDetails: {
            subject,
            publicKey,
            privateKey,
          },
        }
      )
    );
  });

  const results = await Promise.allSettled(tasks);
  let sent = 0;
  let failed = 0;

  for (const result of results) {
    if (result.status === 'fulfilled') {
      sent += 1;
    } else {
      failed += 1;
    }
  }

  return NextResponse.json(
    { sent, failed, skipped: null },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
