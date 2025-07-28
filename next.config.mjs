// next.config.mjs
import pkg from 'next-pwa';
const  withPWA  = pkg;

/** @type {import('next').NextConfig} */
const nextConfig = {
  
  // Optional PWA config (can customize)
  pwa: {
    dest: 'public',
    register: true,
    skipWaiting: true,
   
  },
};

export default withPWA(nextConfig);
