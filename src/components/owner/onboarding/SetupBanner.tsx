"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  Circle,
  ListChecks,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SetupBannerStep {
  label: string;
  singular: string;
  href: string;
  count: number;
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

  const completed = steps.filter((step) => step.count > 0).length;
  const nextStep = steps.find((step) => step.count === 0);

  if (dismissed || !nextStep) return null;

  const summary =
    completed === 0
      ? "Nothing configured yet — start with a category."
      : `Next: add your first ${nextStep.singular}.`;

  const handleDismiss = () => {
    setDismissed(true);
    document.cookie = `setup-banner-dismissed-${restaurantId}=1; path=/; max-age=${
      DISMISS_DAYS * 24 * 60 * 60
    }; samesite=lax`;
  };

  return (
    <aside
      aria-label="Finish setting up your restaurant"
      className="border-b-2 border-secondary/50 bg-gradient-to-r from-secondary/20 via-secondary/10 to-background backdrop-blur supports-[backdrop-filter]:bg-card/80"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <ListChecks className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-medium text-foreground">
                Finish setting up {restaurantName}
              </p>
              <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-primary">
                {completed}/{steps.length}
              </span>
            </div>
            <p className="truncate text-[11px] text-muted-foreground">
              {summary}
            </p>
          </div>
        </div>

        <nav
          aria-label="Setup steps"
          className="flex flex-wrap items-center gap-1.5"
        >
          {steps.map((step) => {
            const isComplete = step.count > 0;

            return (
              <Link
                key={step.href}
                href={step.href}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition-colors",
                  isComplete
                    ? "border-border/70 bg-background/50 text-muted-foreground"
                    : "border-primary/20 bg-background/80 text-foreground hover:bg-background"
                )}
              >
                {isComplete ? (
                  <Check
                    className="h-3 w-3 text-primary"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="h-3 w-3 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                {step.label}
                <span
                  className={cn(
                    "rounded-full px-1 text-[10px] tabular-nums",
                    isComplete
                      ? "bg-primary/10 text-primary"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {step.count}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Button asChild size="sm" className="h-7 rounded-full px-3 text-xs">
            <Link href={nextStep.href}>
              Add {nextStep.singular}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleDismiss}
            aria-label="Dismiss setup guide"
            title="Dismiss setup guide"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
