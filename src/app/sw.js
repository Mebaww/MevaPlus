// app/sw.js
import { defaultCache } from "@serwist/next/worker";
import { Serwist } from "serwist";
import { CacheFirst, NetworkFirst, NetworkOnly } from "serwist/strategies";
import { ExpirationPlugin } from "serwist/plugins";

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,

  runtimeCaching: [
    // 1. POS Pages - NetworkFirst for freshness
    {
      urlPattern: /^\/(waiter|cashier|kitchen)(\/.*)?$/,
      handler: new NetworkFirst({
        cacheName: "pos-pages",
        networkTimeoutSeconds: 3,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 20,
            maxAgeSeconds: 2 * 60 * 60, // 2 hours
          }),
        ],
      }),
    },

    // 2. Static API Data - NetworkFirst, longer cache (MENU DATA)
    {
      urlPattern: /\/api\/(menu|categories|settings)\/.*/,
      handler: new NetworkFirst({
        cacheName: "static-data",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 50,
            maxAgeSeconds: 6 * 60 * 60, // 6 hours for menu
          }),
        ],
      }),
    },

    // 3. API Mutations - NetworkOnly (NO CACHE for orders)
    {
      urlPattern: /\/api\/(order)\/.*/,
      handler: new NetworkOnly(), // Never cache order submissions
    },

    // 4. Static Assets - CacheFirst for performance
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

    // 5. Images - CacheFirst
    {
      urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|avif)$/i,
      handler: new CacheFirst({
        cacheName: "images",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 200,
            maxAgeSeconds: 7 * 24 * 60 * 60, // 7 days
          }),
        ],
      }),
    }
  ],
});



serwist.addEventListeners();