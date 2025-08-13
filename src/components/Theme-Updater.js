"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

export default function ThemeMetaUpdater() {
  const { theme } = useTheme();

  useEffect(() => {
    let metaThemeColor = document.querySelector("meta[name=theme-color]");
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
  }, [theme]);

  return null;
}
