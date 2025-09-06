"use client";

import { useEffect } from "react";
import { initializeCache } from "./indexeddb";

export default function CacheInitializer() {
  useEffect(() => {
    // Initialize cache when component mounts
    const init = async () => {
      try {
        await initializeCache();
        console.log('✅ Cache initialized successfully');
      } catch (error) {
        console.error('❌ Cache initialization failed:', error);
      }
    };
    
    init();
  }, []);

  return null; // This component doesn't render anything
}