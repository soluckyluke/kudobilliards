import { NextRequest } from 'next/server';

export function isSameOriginRequest(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin) return true;

  try {
    return new URL(origin).host === req.nextUrl.host;
  } catch {
    return false;
  }
}

export function escapeTelegramHtml(value: string | null | undefined) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
