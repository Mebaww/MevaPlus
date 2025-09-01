import withPWA from "next-pwa";

const nextConfig = {
 reactStrictMode: true,
};

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";

export default withPWA({
 dest: "public",
 register: true,
 // Prevents a new Service Worker from taking over immediately.
 // This avoids race conditions on iOS.
 skipWaiting: false,

 fallbacks: {
  document: '/_offline',
 },

 runtimeCaching: [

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


  // For the most important API endpoints, "NetworkOnly" strategy will be used.

  {
   urlPattern: /\/api\/(orders|products|items|tables)\/.*/,
   handler: "NetworkOnly",
   options: {
    // Since NetworkOnly doesn't use the cache, we don't need these options.
   },
  },
 
  // Cache static assets aggressively.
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