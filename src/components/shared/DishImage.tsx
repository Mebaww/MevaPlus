"use client";

import React, { useState, useEffect } from "react";
import Image, { type ImageProps } from "next/image";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DishImageProps extends Omit<ImageProps, "src"> {
  src?: string | null;
  fallbackIconClassName?: string;
  fallbackClassName?: string;
}

const DANGEROUS_SCHEMES = /^(javascript|data|vbscript|file):/i;
const SAFE_SRC_PREFIX = /^(https?:\/\/|\/)/i;

export function isExternalUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.startsWith("http://") || url.startsWith("https://");
}

export function isValidImageSrc(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) return false;
  // Disallow scriptable and non-web URI schemes
  if (DANGEROUS_SCHEMES.test(trimmed)) return false;
  return SAFE_SRC_PREFIX.test(trimmed);
}

/**
 * Renders dish images with support for local assets and external URLs.
 * External images load directly on the client with referrer protection and
 * degrade to a fallback icon on failure or invalid input.
 */
export function DishImage({
  src,
  alt,
  className,
  fallbackIconClassName,
  fallbackClassName,
  fill,
  width,
  height,
  unoptimized,
  referrerPolicy = "no-referrer",
  ...rest
}: DishImageProps) {
  const [hasError, setHasError] = useState(false);
  const normalizedSrc = typeof src === "string" ? src.trim() : "";
  const isValid = isValidImageSrc(normalizedSrc);

  // Reset error state when src changes
  useEffect(() => {
    setHasError(false);
  }, [normalizedSrc]);

  if (!isValid || hasError) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-muted/60 text-muted-foreground select-none",
          fill ? "absolute inset-0 size-full" : "",
          className,
          fallbackClassName
        )}
        style={!fill && width && height ? { width, height } : undefined}
        aria-label={alt || "Dish placeholder"}
      >
        <UtensilsCrossed
          className={cn("size-6 opacity-40", fallbackIconClassName)}
          aria-hidden="true"
        />
      </div>
    );
  }

  const shouldBeUnoptimized =
    unoptimized !== undefined ? unoptimized : isExternalUrl(normalizedSrc);

  return (
    <Image
      src={normalizedSrc}
      alt={alt || "Dish image"}
      className={className}
      fill={fill}
      width={!fill ? width : undefined}
      height={!fill ? height : undefined}
      unoptimized={shouldBeUnoptimized}
      referrerPolicy={referrerPolicy}
      onError={() => setHasError(true)}
      {...rest}
    />
  );
}
