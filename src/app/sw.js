import { defaultCache } from "@serwist/next/worker";
import { Serwist } from "serwist";
import { CacheFirst, NetworkFirst, NetworkOnly } from "serwist";
import { ExpirationPlugin } from "serwist";

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,

  runtimeCaching: [
    // 1. Pages - NetworkFirst for freshness, with NetworkTimeout for fast offline fallback.
    // This is the correct strategy for dynamic pages that should be up-to-date.
    {
      urlPattern: /^\/(waiter|cashier|kitchen)(\/.*)?$/,
      handler: new NetworkFirst({
        cacheName: "pos-pages",
        networkTimeoutSeconds: 3, // Fallback to cache after 3 seconds
        plugins: [
          new ExpirationPlugin({
            maxEntries: 20,
            maxAgeSeconds: 2 * 60 * 60, // 2 hours
          }),
        ],
      }),
    },

    // 2. Images - New, more robust pattern for images, including those from public and Next.js.
    // We use a regular expression that checks if the request URL ends with an image extension.
    {
      urlPattern: ({ request }) => request.destination === "image",
      handler: new CacheFirst({
        cacheName: "images",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 200,
            maxAgeSeconds: 7 * 24 * 60 * 60, // 7 days
          }),
        ],
      }),
    },
    
    // 3. Static Assets - CacheFirst for performance.
    {
      urlPattern: /\.(?:js|css|woff|woff2|ttf|eot)$/i,
      handler: new CacheFirst({
        cacheName: "static-assets",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 100,
            maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
          }),
        ],
      }),
    },

    // 4. API Mutations - NetworkOnly. This should be placed after any other more specific API rules.
    {
      urlPattern: /\/api\/(order|dishes)\/(create|update|approve|cancel)?/i,
      handler: new NetworkOnly(), // Never cache order submissions
      method: "POST"
    },

    // 5. Static API Data - NetworkFirst, longer cache for menu data.
    // This should be the last API rule to ensure more specific rules run first.
    {
      urlPattern: /\/api\/(dishes|order)\/.*/,
      handler: new NetworkFirst({
        cacheName: "static-data",
        networkTimeoutSeconds: 3,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 50,
            maxAgeSeconds: 6 * 60 * 60, // 6 hours for menu
          }),
        ],
      }),
    },
    // The defaultCache from Serwist handles other Next.js static assets and pages
    ...defaultCache,
  ],
});

serwist.addEventListeners();