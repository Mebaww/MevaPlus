import withPWA from "next-pwa";

const nextConfig = {
  reactStrictMode: true,
};

export default withPWA({
  dest: "public",
  register: true,
  skipWaiting: true,

  runtimeCaching: [
    // 1. CRITICAL DATA - NetworkFirst (FRESH DATA REQUIRED)
    {
      urlPattern: /\/api\/(orders|payments|menu|inventory|tables)\/?.*/,
      handler: "NetworkFirst",
      options: {
        cacheName: "critical-data-cache",
        networkTimeoutSeconds: 3, // Wait 3 seconds for fresh data
        expiration: {
          maxEntries: 100,
          maxAgeSeconds: 2 * 60, // Only 2 minutes for critical data
        },
      },
    },

    // 2. APP PAGES - NetworkFirst (But with longer cache)
    {
      urlPattern: /^\/(waiter|cashier|kitchen)\/?.*/,
      handler: "NetworkFirst",
      options: {
        cacheName: "app-pages-cache",
        networkTimeoutSeconds: 2,
        expiration: {
          maxEntries: 50,
          maxAgeSeconds: 30 * 60, // 30 minutes for UI pages
        },
      },
    },

    // 3. STATIC ASSETS - CacheFirst (OK to cache aggressively)
    {
      urlPattern: /\.(?:js|css|woff|woff2|ttf|eot|png|jpg|jpeg|gif|svg|ico)$/,
      handler: "CacheFirst",
      options: {
        cacheName: "static-assets",
        expiration: {
          maxEntries: 200,
          maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
        },
      },
    },

    // 4. FALLBACK for offline mode
    {
      urlPattern: /\/_offline/,
      handler: "CacheFirst",
      options: {
        cacheName: "offline-fallback",
        expiration: {
          maxEntries: 1,
          maxAgeSeconds: 365 * 24 * 60 * 60, // 1 year
        },
      },
    },
  ],
})(nextConfig);