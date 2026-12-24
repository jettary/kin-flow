import type { NextConfig } from 'next';
const config: NextConfig = {
  serverExternalPackages: ['pg', '@electric-sql/pglite'],
  poweredByHeader: false,
  // Visitors without a session (kinflow_session, src/server/auth.ts) get the static landing page.
  // Invitations, failed sign-ins and ?signin keep the focused sign-in screen.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/',
          destination: '/welcome',
          missing: [
            { type: 'cookie', key: 'kinflow_session' },
            { type: 'query', key: 'invite' },
            { type: 'query', key: 'signin' },
            { type: 'query', key: 'authError' },
          ],
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};
export default config;
