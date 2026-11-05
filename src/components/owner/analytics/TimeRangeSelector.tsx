"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { normalizeTimeRange } from "@/lib/analytics-range";
import type { TimeRange } from "@/types/analytics";

type TimeRangeOption = {
  label: string;
  value: TimeRange;
};

const timeRanges: TimeRangeOption[] = [
  { label: "Week", value: "7d" },
  { label: "Month", value: "30d" },
  { label: "Last Month", value: "lastMonth" },
  { label: "3 Months", value: "90d" },
  { label: "6 Months", value: "180d" },
  { label: "Year", value: "365d" },
];

export default function TimeRangeSelector() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = normalizeTimeRange(searchParams.get("timeRange"));

  const handleChange = (value: TimeRange) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("timeRange", value);
    router.replace(`${pathname}?${params.toString()}`);
  };

  return (
    <nav
      className="flex gap-2 mb-3 mt-3 md:mt-0 sticky top-0 z-20 bg-background flex-wrap"
      role="tablist"
    >
      {timeRanges.map(({ label, value }) => (
        <button
          key={value}
          onClick={() => handleChange(value)}
          className={`px-3 py-1 rounded-full cursor-pointer text-sm font-medium border transition-colors ${
            current === value
              ? "bg-primary text-white border-primary"
              : "bg-card text-foreground hover:bg-muted"
          }`}
          aria-pressed={current === value}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
