"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Circle, Moon, Sun, X } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";

export interface SetupBannerStep {
  label: string;
  singular: string;
  actionLabel?: string;
  href: string;
  count: number;
}

interface SetupBannerProps {
  restaurantId: number;
  restaurantName: string;
  steps: SetupBannerStep[];
}

const DISMISS_DAYS = 7;
const THEME_TIP_DISMISS_DAYS = 30;

export function SetupBanner({
  restaurantId,
  restaurantName,
  steps,
}: SetupBannerProps) {
  const [setupDismissed, setSetupDismissed] = useState(false);
  const [themeDismissed, setThemeDismissed] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();

  const completed = steps.filter((step) => step.count > 0).length;
  const nextStep = steps.find((step) => step.count === 0);

  const handleDismissSetup = () => {
    setSetupDismissed(true);
    document.cookie = `setup-banner-dismissed-${restaurantId}=1; path=/; max-age=${
      DISMISS_DAYS * 24 * 60 * 60
    }; samesite=lax`;
  };

  const handleDismissTheme = () => {
    setThemeDismissed(true);
    document.cookie = `setup-theme-dismissed-${restaurantId}=1; path=/; max-age=${
      THEME_TIP_DISMISS_DAYS * 24 * 60 * 60
    }; samesite=lax`;
  };

  // When setup is complete, show theme customization tip
  if (!nextStep) {
    if (themeDismissed) return null;

    return (
      <aside
        aria-label="Customize your workspace theme"
        className="border-b border-primary/15 bg-gradient-to-r from-primary/[0.08] via-background to-secondary/[0.12]"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="h-8 w-1 shrink-0 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium text-foreground">
                  Setup complete! {restaurantName} is ready
                </p>
                <span className="shrink-0 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  {steps.length}/{steps.length} done
                </span>
              </div>
              <p className="truncate text-[11px] text-muted-foreground">
                Tip: Personalize your workspace appearance with light or dark theme.
              </p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
              className="h-7 gap-1.5 rounded-full px-3 text-xs"
            >
              {mounted && resolvedTheme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Switch to Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Switch to Dark</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleDismissTheme}
              aria-label="Dismiss theme tip"
              title="Dismiss theme tip"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </aside>
    );
  }

  if (setupDismissed) return null;

  const summary =
    completed === 0
      ? "Nothing configured yet — start with a category."
      : `Next: ${nextStep.actionLabel || `add your first ${nextStep.singular}`}.`;

  return (
    <aside
      aria-label="Finish setting up your restaurant"
      className="border-b border-primary/15 bg-gradient-to-r from-primary/[0.08] via-background to-secondary/[0.12]"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="h-8 w-1 shrink-0 rounded-full bg-primary"
            aria-hidden="true"
          />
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
              {nextStep.actionLabel || `Add ${nextStep.singular}`}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleDismissSetup}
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
