"use client";

import { useEffect, useState } from "react";
import { useMediaQuery } from "@react-hook/media-query";

import MobileLayout from "./MobileLayout";
import DesktopLayout from "./DesktopLayout";

export default function ResponsiveLayout({ children }) {
  const [mounted, setMounted] = useState(false);

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const isTablet = useMediaQuery("(min-width: 768px) and (max-width: 1023px)");
  const isMobile = useMediaQuery("(max-width: 767px)");

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  if (isDesktop) return <DesktopLayout>{children}</DesktopLayout>;
  if (isTablet) return <DesktopLayout>{children}</DesktopLayout>; 
  return <MobileLayout>{children}</MobileLayout>; 
}
