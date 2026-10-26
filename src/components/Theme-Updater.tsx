"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

export default function ThemeMetaUpdater() {
  const { theme } = useTheme();

  useEffect(() => {
    let metaThemeColor = document.querySelector<HTMLMetaElement>(
      "meta[name=theme-color]"
    );
    if (!metaThemeColor) {
      metaThemeColor = document.createElement("meta");
      metaThemeColor.name = "theme-color";
      document.head.appendChild(metaThemeColor);
    }

    if (metaThemeColor) {
      if (theme === "dark") {
        metaThemeColor.setAttribute("content", "#000000"); // dark mode color
      } else {
        metaThemeColor.setAttribute("content", "#ffffff"); // light mode color
      }
    }

    if (process.env.NODE_ENV === "development" && typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister();
        }
      });
      if ("caches" in window) {
        caches.keys().then((keys) => {
          for (const key of keys) {
            caches.delete(key);
          }
        });
      }
    }
  }, [theme]);

  return null;
}
