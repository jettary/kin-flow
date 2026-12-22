'use client';
import { Analytics } from '@vercel/analytics/next';
import { redactUrl } from '@/lib/redact-url';

export function WebAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: redactUrl(event.url) })} />;
}
