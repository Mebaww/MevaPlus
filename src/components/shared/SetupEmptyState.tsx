import { Info, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SetupEmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function SetupEmptyState({
  icon: Icon,
  title,
  description,
  hint,
  action,
  className,
}: SetupEmptyStateProps) {
  return (
    <div
      className={cn(
        "rounded-xl border-2 border-dashed border-border bg-card/60 px-6 py-10 text-center",
        className
      )}
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>

        <div className="space-y-1.5">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>

        {hint && (
          <div className="flex w-full items-start gap-2 rounded-lg border border-border/70 bg-background/70 px-3 py-2 text-left text-xs leading-relaxed text-muted-foreground">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>{hint}</span>
          </div>
        )}

        {action && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {action}
          </div>
        )}
      </div>
    </div>
  );
}
