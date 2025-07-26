// next.config.mjs
import pkg from 'next-pwa';
const  withPWA  = pkg;

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.freepik.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.pixabay.com',
      },
    ],
  },
  // Optional PWA config (can customize)
  pwa: {
    dest: 'public',
    register: true,
    skipWaiting: true,
   
  },
};

export default withPWA(nextConfig);
