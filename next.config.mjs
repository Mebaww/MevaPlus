import withPWA from "next-pwa";

const nextConfig = {
  reactStrictMode: true,
};

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";

export default withPWA({
  dest: "public",
  register: true,
  skipWaiting: true,

  fallbacks: {
    document: '/_offline',
  },

  runtimeCaching: [
    // Cache all critical app pages (waiter, cashier, kitchen) with CacheFirst
    {
      urlPattern: /^\/(waiter|cashier|kitchen)\/?.*/,
      handler: "NetworkFirst",
      options: {
        cacheName: "critical-pages-cache",
        expiration: {
          maxEntries: 100,
          maxAgeSeconds: 7 * 24 * 60 * 60, // 7 days
        },
        cacheableResponse: {
          statuses: [0, 200],
        },
      },
    },

    // Cache static assets aggressively
    {
      urlPattern: /\.(?:js|css|woff|woff2|ttf|eot|png|jpg|jpeg|gif|svg|ico|webp|avif)$/,
      handler: "CacheFirst",
      options: {
        cacheName: "static-assets",
        expiration: {
          maxEntries: 200,
          maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
        },
      },
    },

    // Cache API responses for all critical functionalities
    {
      urlPattern: /\/api\/(waiter|cashier|kitchen)\/?.*/,
      handler: "NetworkFirst",
      options: {
        cacheName: "critical-api-cache",
        networkTimeoutSeconds: 3,
        expiration: {
          maxEntries: 50,
          maxAgeSeconds: 24 * 60 * 60, // 24 hours
        },
      },
    },

    // Fallback for other pages
    {
      urlPattern: /^.*\/$/,
      handler: "NetworkFirst",
      options: {
        cacheName: "all-pages",
        networkTimeoutSeconds: 3,
        expiration: {
          maxEntries: 50,
          maxAgeSeconds: 24 * 60 * 60,
        },
      },
    },
  ],
})(nextConfig);