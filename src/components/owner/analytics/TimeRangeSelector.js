"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

const timeRanges = [
  { label: "Week", value: "7d" },
  { label: "Month", value: "30d" },
  { label: "3 Months", value: "90d" },
  { label: "6 Months", value: "180d" },
  { label: "Year", value: "365d" },
];

export default function TimeRangeSelector() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get("timeRange") || "90d";

  const handleChange = (value) => {
    const params = new URLSearchParams(searchParams);
    params.set("timeRange", value);
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex gap-2 mb-4 sticky top-0 z-20 bg-neutral-50 py-2">
      {timeRanges.map(({ label, value }) => (
        <button
          key={value}
          onClick={() => handleChange(value)}
          className={`px-3 py-1 rounded-full cursor-pointer text-sm font-medium border ${
            current === value
              ? "bg-primary text-white border-primary"
              : "bg-white text-primary border-gray-300"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
