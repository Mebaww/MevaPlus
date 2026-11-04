"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SetupBannerStep {
  label: string;
  href: string;
  complete: boolean;
}

interface SetupBannerProps {
  restaurantId: number;
  restaurantName: string;
  steps: SetupBannerStep[];
}

const DISMISS_DAYS = 7;

export function SetupBanner({
  restaurantId,
  restaurantName,
  steps,
}: SetupBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  const completed = steps.filter((step) => step.complete).length;
  const nextStep = steps.find((step) => !step.complete);

  if (dismissed || !nextStep) return null;

  const handleDismiss = () => {
    setDismissed(true);
    document.cookie = `setup-banner-dismissed-${restaurantId}=1; path=/; max-age=${
      DISMISS_DAYS * 24 * 60 * 60
    }; samesite=lax`;
  };

  return (
    <aside
      aria-label="Finish setting up your restaurant"
      className="border-b border-primary/20 bg-primary text-primary-foreground"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5 text-xs sm:px-4 sm:text-sm">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles
            className="h-4 w-4 shrink-0 text-secondary"
            aria-hidden="true"
          />
          <span className="truncate font-medium">
            Finish setting up {restaurantName}
          </span>
          <span className="shrink-0 rounded-full bg-primary-foreground/10 px-2 py-0.5 text-[11px] text-primary-foreground/80">
            {completed}/{steps.length}
          </span>
        </div>

        <nav
          aria-label="Setup steps"
          className="flex flex-wrap items-center gap-1.5"
        >
          {steps.map((step) => (
            <Link
              key={step.href}
              href={step.href}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 transition-colors",
                step.complete
                  ? "border-primary-foreground/15 text-primary-foreground/70"
                  : "border-primary-foreground/20 bg-primary-foreground/10 hover:bg-primary-foreground/20"
              )}
            >
              <span
                className={cn(
                  "flex h-3.5 w-3.5 items-center justify-center rounded-full",
                  step.complete
                    ? "bg-secondary text-secondary-foreground"
                    : "border border-primary-foreground/40"
                )}
              >
                {step.complete && (
                  <Check className="h-2.5 w-2.5" aria-hidden="true" />
                )}
              </span>
              {step.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Link
            href={nextStep.href}
            className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary/90"
          >
            Continue setup
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss setup guide"
            title="Dismiss setup guide"
            className="rounded-full p-1 text-primary-foreground/70 transition-colors hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
