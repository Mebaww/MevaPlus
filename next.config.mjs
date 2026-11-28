import withSerwistInit from '@serwist/next';

// Fallback to local connection strings when DATABASE_URL is unset in development/builds
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = process.env.DATABASE_DEV || process.env.DIRECT_URL;
}

if (process.env.NODE_ENV === 'production') {
  const dbUrl = process.env.DATABASE_URL || process.env.DATABASE_PREV;
  if (dbUrl && !process.env.DATABASE_PREV) {
    process.env.DATABASE_PREV = dbUrl;
  }
  if (dbUrl && !process.env.DATABASE_URL) {
    process.env.DATABASE_URL = dbUrl;
  }
}

if (process.env.NODE_ENV === 'production' && process.env.VERCEL) {
  const requiredEnv = ['DATABASE_URL', 'NEXTAUTH_SECRET'];
  const missing = requiredEnv.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  }
}

const withSerwist = withSerwistInit({
  cacheOnNavigation: false,
  swSrc: 'src/app/sw.js',
  swDest: 'public/sw.js',
  disable: process.env.NODE_ENV === 'development',
});

const isDev = process.env.NODE_ENV !== 'production';

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https: http:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss: ws:",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  generateEtags: false,

  // The realtime diagnostics route performs a real Socket.IO handshake from the
  // server. Keep the client out of the server bundle so webpack resolves the
  // Node build instead of the browser build.
  serverExternalPackages: ['socket.io-client'],

  images: {
    formats: ['image/webp', 'image/avif'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);