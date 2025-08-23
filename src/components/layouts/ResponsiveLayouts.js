"use client";

import { useEffect, useState } from "react";
import { useMediaQuery } from "@react-hook/media-query";

import MobileLayout from "./MobileLayout";
import DesktopLayout from "./DesktopLayout";

export default function ResponsiveLayout({ children }) {
  const [mounted, setMounted] = useState(false);
  
  // A single, direct check for "desktop-like" screens (768px and wider)
  const isDesktopOrTablet = useMediaQuery("(min-width: 768px)");

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  // Render the appropriate layout based on a single condition
  if (isDesktopOrTablet) {
    return <DesktopLayout>{children}</DesktopLayout>;
  } else {
    return <MobileLayout>{children}</MobileLayout>;
  }
}