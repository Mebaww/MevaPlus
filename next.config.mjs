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
    // Your existing rules...

    // Cache all /waiter pages
    {
      urlPattern: /^\/waiter\/?.*/,
      handler: "NetworkFirst",
      options: {
        cacheName: "pages-cache",
        expiration: {
          maxEntries: 50,
          maxAgeSeconds: 24 * 60 * 60,
        },
        networkTimeoutSeconds: 5,
      },
    },

    // Cache all other pages using a StaleWhileRevalidate strategy.
    {
      urlPattern: /^.*\/$/,
      handler: "StaleWhileRevalidate",
      options: {
        cacheName: "all-pages",
        expiration: {
          maxEntries: 50,
        },
      },
    },
    // ... all your other rules
  ],
})(nextConfig);