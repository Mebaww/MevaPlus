import withPWA from 'next-pwa';

/** @type {import('next').NextConfig} */
const nextConfig = {

};

const pwaConfig = withPWA({
  dest: 'public',
  register: true,
  
  skipWaiting: true,
})({ // <--- Call the function returned by withPWA with your nextConfig
  ...nextConfig,
});

export default pwaConfig;