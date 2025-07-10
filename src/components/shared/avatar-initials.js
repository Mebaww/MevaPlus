"use client";

import React from "react";

export function AvatarInitials({ name = "?", size = 40, className = "" }) {
  const initials = getInitials(name);
  const bgColor = getColorFromName(name);

  return (
    <div
      className={`flex items-center justify-center rounded-full text-white font-semibold text-sm ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: bgColor,
      }}
    >
      {initials}
    </div>
  );
}

// --- Helpers ---
function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0).toUpperCase() +
    parts[parts.length - 1].charAt(0).toUpperCase()
  );
}

function getColorFromName(name) {
  const colors = [
    "#03513e", "#F0B949", "#1E90FF", "#8A2BE2", "#FF6347", "#00CED1", "#FF69B4"
  ];
  const hash = [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
}
