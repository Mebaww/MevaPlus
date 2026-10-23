"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface AvatarInitialsProps {
  name?: string | null;
  size?: number;
  className?: string;
}

export function AvatarInitials({ name = "?", size = 40, className }: AvatarInitialsProps) {
  const safeName = name || "?";
  const initials = getInitials(safeName);
  const bgColor = getColorFromName(safeName);

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full font-semibold text-white select-none",
        "shadow-sm ring-1 ring-black/10 dark:ring-white/10",
        className
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        backgroundColor: bgColor,
      }}
    >
      {initials}
    </div>
  );
}

function getInitials(name: string) {
  if (!name) return "?";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0).toUpperCase() +
    parts[parts.length - 1].charAt(0).toUpperCase()
  );
}

function getColorFromName(name: string) {
  const colors = [
    "#03513e", // deep green
    "#F0B949", // golden
    "#1E90FF", // blue
    "#8A2BE2", // purple
    "#FF6347", // tomato
    "#00CED1", // teal
    "#FF69B4", // pink
  ];
  const hash = [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
}
