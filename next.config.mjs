import withPWA from "next-pwa";

const nextConfig = {
 reactStrictMode: true,
};

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";

export default withPWA({
 dest: "public",
 register: true,
 // It's safer to avoid immediate Service Worker activation to prevent race conditions.
 skipWaiting: false,

 fallbacks: {
  document: '/_offline',
 },

 runtimeCaching: [
  // Use StaleWhileRevalidate for all pages, including /waiter.
  // This ensures the UI loads instantly from the cache while updating in the background.
  {
   urlPattern: /^\/(waiter|cashier|kitchen)\/?.*/,
   handler: "StaleWhileRevalidate",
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

  // Use NetworkOnly for your most critical API calls to ensure data accuracy.
  {
   urlPattern: /\/api\/(orders|products|items|tables)\/.*/,
   handler: "NetworkOnly",
  },

  // Cache all other static assets aggressively.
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
 ],
})(nextConfig);