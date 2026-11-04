import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { CheckCircle2, MoreVertical, ReceiptText } from "lucide-react";

import { ModeToggle } from "@/components/mode-toggle";
import { DEMO_MODE } from "@/lib/demo";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const menuStrip = [
  { name: "Shekla Tibs", price: 1250, src: "/images/avif/sheklatibs.avif" },
  { name: "Kitfo", price: 1000, src: "/images/avif/kitfo.avif" },
  { name: "Shiro", price: 350, src: "/images/avif/shiro.avif" },
  { name: "Ferfir", price: 280, src: "/images/avif/ferfir.avif" },
  { name: "Buna", price: 60, src: "/images/avif/buna.avif" },
];

const roles = [
  {
    role: "Owner",
    body: "Counted receipts at midnight. Now reads the week on one chart.",
  },
  {
    role: "Manager",
    body: "Keeps the menu, tables, and add-ons right between two service calls.",
  },
  {
    role: "Waiter",
    body: "Sends what the table actually said — notes, add-ons, and all.",
  },
  {
    role: "Kitchen",
    body: "Tracks what is on the pass, so nothing leaves the counter cold.",
  },
  {
    role: "Cashier",
    body: "Closes visits cleanly, so nobody counts a drawer twice.",
  },
];

const serviceStory = [
  {
    time: "12:02",
    body: "Doors open. Six tables sit down in four minutes, and the board shows who has T3 before anyone asks.",
  },
  {
    time: "12:07",
    body: "“Kitfo, no mitmita.” The note stays attached to the order, not to a waiter’s memory.",
  },
  {
    time: "12:41",
    body: "T5 asks for the bill from across the room. The board turns amber before the waiter reaches the table.",
  },
  {
    time: "16:10",
    body: "The last chair goes in. Receipts, totals, and dishes are already counted.",
  },
];

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-[#b9801a] focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/* The only filled control on the page. Gold means “primary action”. */
const CTA_GOLD = `inline-flex items-center justify-center rounded-lg bg-[#F0B949] px-5 py-3 text-[15px] font-semibold text-[#0f2e24] transition-colors hover:bg-[#e8b23e] active:bg-[#dda82f] ${FOCUS}`;

function Wordmark() {
  return (
    <span className="text-[15px] font-semibold tracking-[-0.02em]">
      Meva<span className="text-[#8a5c00] dark:text-[#F0B949]">Plus</span>
    </span>
  );
}

function LiveDot({ label }: { label: string }) {
  return (
    <span className="flex items-center gap-2 text-[11px] text-foreground/60">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Mockup — waiter table board                                         */
/* ------------------------------------------------------------------ */

type BoardStatus = "available" | "inuse" | "billing" | "paid";

const boardPill: Record<BoardStatus, { label: string; cls: string }> = {
  available: {
    label: "Available",
    cls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  inuse: {
    label: "In use",
    cls: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  },
  billing: {
    label: "Billing",
    cls: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  paid: {
    label: "Paid",
    cls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
};

const boardTables: Array<{
  name: string;
  seats: number;
  status: BoardStatus;
  orders?: number;
  round?: boolean;
}> = [
  { name: "T1", seats: 4, status: "available" },
  { name: "T2", seats: 4, status: "inuse", orders: 2 },
  { name: "T3", seats: 6, status: "billing" },
  { name: "T4", seats: 2, status: "available", round: true },
  { name: "T5", seats: 4, status: "inuse", orders: 3 },
  { name: "T6", seats: 6, status: "paid" },
];

function TableMini({
  name,
  seats,
  status,
  orders,
  round,
}: (typeof boardTables)[number]) {
  return (
    <div className="relative rounded-lg border border-foreground/[0.08] bg-card p-2.5">
      {orders ? (
        <span className="absolute left-2 top-2 rounded-full bg-foreground px-1.5 py-px text-[9px] font-semibold tabular-nums text-background">
          {orders}
        </span>
      ) : null}
      {status !== "available" ? (
        <MoreVertical
          size={12}
          aria-hidden
          className="absolute right-2 top-2 text-foreground/30"
        />
      ) : null}

      <div
        className={`mx-auto mt-3 flex h-12 w-12 flex-col items-center justify-center bg-muted ${
          round ? "rounded-full" : "rounded-lg"
        }`}
      >
        <p className="text-[13px] font-semibold leading-none">{name}</p>
        <p className="mt-1 text-[10px] leading-none text-foreground/60">
          {seats} seats
        </p>
      </div>

      <div className="mt-2.5 text-center">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${boardPill[status].cls}`}
        >
          {status === "paid" && <CheckCircle2 size={10} aria-hidden />}
          {status === "billing" && <ReceiptText size={10} aria-hidden />}
          {boardPill[status].label}
        </span>
      </div>
    </div>
  );
}

function WaiterBoardMock() {
  return (
    <div
      role="img"
      aria-label="Waiter table board for the main hall. Six tables: T1 and T4 available, T2 and T5 in use, T3 billing, T6 paid."
      className="overflow-hidden rounded-xl border border-foreground/[0.08] bg-card shadow-[0_1px_2px_rgba(0,0,0,0.05),0_24px_48px_-24px_rgba(0,0,0,0.28)]"
    >
      <div className="flex items-center justify-between border-b border-foreground/[0.08] px-4 py-2.5">
        <p className="text-[11px] font-medium text-foreground/60">
          Waiter · Main hall
        </p>
        <LiveDot label="Realtime" />
      </div>

      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1 text-[11px] font-medium text-background">
            All tables <span className="tabular-nums opacity-60">6</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1 text-[11px] font-medium text-foreground/70">
            Awaiting release <span className="tabular-nums opacity-60">1</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1 text-[11px] font-medium text-foreground/70">
            Billing <span className="tabular-nums opacity-60">1</span>
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-foreground/60">
          {[
            ["bg-emerald-500", "Available"],
            ["bg-sky-500", "In use"],
            ["bg-amber-500", "Billing"],
            ["bg-emerald-600", "Paid"],
          ].map(([dot, label]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${dot}`} />
              {label}
            </span>
          ))}
        </div>

        <div className="mt-4 rounded-lg bg-muted/60 p-3">
          <p className="mb-3 text-[12px] font-semibold text-foreground/70">
            Main hall
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {boardTables.map((t) => (
              <TableMini key={t.name} {...t} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mockup — owner revenue chart                                        */
/* ------------------------------------------------------------------ */

/* Weekly points, ETB thousands: dine-in and delivery. */
const chartDineIn = [6.2, 8.4, 7.1, 9.8, 14.5, 16.8, 13.2];
const chartDelivery = [1.1, 1.6, 1.3, 2.2, 3.4, 4.1, 2.9];

function pointList(values: number[]): string {
  return values
    .map((v, i) => `${20 + i * 88},${(200 - (v / 18) * 170).toFixed(1)}`)
    .join(" ");
}

function areaPath(values: number[]): string {
  return (
    `M ${values
      .map((v, i) => `${20 + i * 88},${(200 - (v / 18) * 170).toFixed(1)}`)
      .join(" L ")}` + " L 548,200 L 20,200 Z"
  );
}

function RevenueChartMock() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="overflow-hidden rounded-xl border border-foreground/[0.08] bg-card shadow-[0_1px_2px_rgba(0,0,0,0.05),0_24px_48px_-24px_rgba(0,0,0,0.28)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-foreground/[0.08] px-5 py-4">
        <div>
          <p className="text-[15px] font-semibold">Revenue</p>
          <p className="mt-0.5 text-[12px] text-foreground/60">
            Last 7 days, grouped by day
          </p>
        </div>
        <div className="text-right">
          <p className="text-[18px] font-semibold tabular-nums">ETB 92,600</p>
          <p className="text-[12px] font-medium text-emerald-700 dark:text-emerald-400">
            +8.2% vs last week
          </p>
        </div>
      </div>

      <div className="px-2 pb-2 pt-5 sm:px-5">
        <svg
          viewBox="0 0 560 220"
          className="h-auto w-full text-foreground/65"
          aria-hidden
        >
          <defs>
            <linearGradient id="meva-dine" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.4} />
              <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="meva-del" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-chart-2)" stopOpacity={0.45} />
              <stop offset="95%" stopColor="var(--color-chart-2)" stopOpacity={0.03} />
            </linearGradient>
          </defs>

          {[30, 87, 143].map((y) => (
            <line
              key={y}
              x1="20"
              x2="548"
              y1={y}
              y2={y}
              className="stroke-foreground/[0.08]"
              strokeWidth="1"
            />
          ))}
          <line
            x1="20"
            x2="548"
            y1="200"
            y2="200"
            className="stroke-foreground/15"
            strokeWidth="1"
          />

          <path className="lp-fade" d={areaPath(chartDelivery)} fill="url(#meva-del)" />
          <polyline
            className="lp-draw"
            points={pointList(chartDelivery)}
            fill="none"
            stroke="var(--color-chart-2)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path className="lp-fade" d={areaPath(chartDineIn)} fill="url(#meva-dine)" />
          <polyline
            className="lp-draw"
            points={pointList(chartDineIn)}
            fill="none"
            stroke="var(--color-chart-1)"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {["18k", "12k", "6k", "0"].map((label, i) => (
            <text
              key={label}
              x="548"
              y={[30, 87, 143, 200][i]}
              textAnchor="end"
              className="fill-current"
              fontSize="10"
              dy="-4"
            >
              {label}
            </text>
          ))}

          {days.map((d, i) => (
            <text
              key={d}
              x={20 + i * 88}
              y="216"
              textAnchor={i === 0 ? "start" : "middle"}
              className="fill-current"
              fontSize="11"
            >
              {d}
            </text>
          ))}
        </svg>
      </div>

      <div className="flex items-center gap-4 border-t border-foreground/[0.08] px-5 py-3 text-[12px] text-foreground/60">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: "var(--color-chart-1)" }}
          />
          Dine in
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: "var(--color-chart-2)" }}
          />
          Delivery
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main"
        className={`sr-only rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 ${FOCUS}`}
      >
        Skip to content
      </a>

      {/* ------------------------------------------------ Header ------ */}
      <header className="sticky top-0 z-40 border-b border-foreground/[0.08] bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <Link
            href="/"
            aria-label="MevaPlus home"
            className={`-my-3 rounded-md py-3 pr-2 ${FOCUS}`}
          >
            <Wordmark />
          </Link>

          <nav className="hidden items-center gap-7 text-[14px] md:flex">
            {[
              ["Product", "#product"],
              ["Menu", "#menu"],
              ["Roles", "#roles"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className={`rounded-md py-3 text-foreground/70 transition-colors hover:text-foreground ${FOCUS}`}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ModeToggle />
            <Link href="/login?demo=1" className={CTA_GOLD}>
              Open the demo
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        {/* ------------------------------------------------- Hero ------- */}
        <section className="mx-auto flex max-w-6xl flex-col justify-center px-6 pb-16 pt-12 sm:pt-16 lg:min-h-[90vh] lg:pb-24">
          <div className="grid w-full items-center gap-14 lg:grid-cols-2">
            <div>
              <p className="lp-fade text-[14px] text-foreground/60">
                Restaurant software for the floor
              </p>

              <h1 className="lp-fade lp-d1 mt-5 max-w-[32rem] text-[2.5rem] font-semibold leading-[1.06] tracking-[-0.035em] sm:text-[3.25rem] lg:text-[3.75rem]">
                At the busiest hour, everything runs on one person&apos;s
                memory.
              </h1>

              <p className="lp-fade lp-d2 mt-6 max-w-lg text-[15px] leading-7 text-foreground/70 sm:text-base sm:leading-[1.7]">
                Six tables sit down in four minutes. The kitchen runs out of
                shiro. Someone wants the bill. MevaPlus keeps the whole floor on
                one screen, so the shift stops living in your head.
              </p>

              <div className="lp-fade lp-d3 mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href="/login?demo=1" className={CTA_GOLD}>
                  Open the demo
                </Link>
                <a
                  href="#product"
                  className={`rounded-md py-3 text-[15px] font-medium text-foreground/70 transition-colors hover:text-foreground ${FOCUS}`}
                >
                  See the owner&apos;s view
                </a>
              </div>

              {DEMO_MODE && (
                <p className="lp-fade lp-d3 mt-5 text-[13px] text-foreground/60">
                  No sign-up. Runs on a sample restaurant.
                </p>
              )}
            </div>

            <div className="lp-fade lp-d2">
              <WaiterBoardMock />
            </div>
          </div>
        </section>

        {/* ------------------------------------------- One lunch ------- */}
        <section className="border-t border-foreground/[0.08]">
          <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <h2 className="max-w-sm text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-4xl">
                  One lunch service, four moments.
                </h2>
                <p className="mt-4 max-w-xs text-[15px] leading-7 text-foreground/70">
                  The same order moving through the same restaurant, from the
                  first table to the last receipt.
                </p>
              </div>

              <ol className="grid gap-y-8 lg:col-span-7">
                {serviceStory.map((moment) => (
                  <li
                    key={moment.time}
                    className="grid gap-x-6 gap-y-1.5 sm:grid-cols-[4rem_1fr]"
                  >
                    <span className="pt-0.5 font-mono text-[12px] tabular-nums text-foreground/60">
                      {moment.time}
                    </span>
                    <p className="max-w-xl text-[15px] leading-7 text-foreground/85">
                      {moment.body}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------- Showcase ------ */}
        <section
          id="product"
          className="scroll-mt-20 border-t border-foreground/[0.08] bg-muted/40"
        >
          <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <h2 className="text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-4xl">
                  By the time the chairs go up, the day is closed.
                </h2>
                <p className="mt-4 max-w-sm text-[15px] leading-7 text-foreground/70">
                  Every order is written down as it happens — dine-in,
                  delivery, takeaway, dish by dish. Nobody sits alone at
                  midnight with a drawer of receipts and a calculator.
                </p>
                <p className="mt-3 max-w-sm text-[15px] leading-7 text-foreground/70">
                  Switch from one day to a full year on the same chart, then
                  drill into any dish.
                </p>
              </div>
              <div className="lg:col-span-7">
                <RevenueChartMock />
              </div>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------- Menu ---- */}
        <section id="menu" className="scroll-mt-20 border-t border-foreground/[0.08]">
          <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <h2 className="max-w-sm text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-4xl">
                  The menu your guests actually read.
                </h2>
                <p className="mt-4 max-w-xs text-[15px] leading-7 text-foreground/70">
                  Five dishes from the demo restaurant, with the photos and
                  prices the floor sees. Add-ons and notes travel with every
                  line a waiter sends.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-xl border border-foreground/[0.08] bg-card px-4 py-2 sm:px-5">
                  <ul className="divide-y divide-foreground/[0.08]">
                    {menuStrip.map((dish) => (
                      <li
                        key={dish.name}
                        className="flex items-center gap-4 py-3"
                      >
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border border-foreground/[0.08]">
                          <Image
                            src={dish.src}
                            alt={`Photo of ${dish.name}`}
                            width={80}
                            height={80}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <p className="text-[15px] font-medium">{dish.name}</p>
                        <span
                          aria-hidden
                          className="mx-1 mb-1.5 hidden flex-1 border-b border-dotted border-foreground/25 sm:block"
                        />
                        <p className="ml-auto font-mono text-[13px] tabular-nums text-foreground/80">
                          {dish.price.toLocaleString("en-US")}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <p className="border-t border-foreground/[0.08] py-3 text-[13px] text-foreground/60">
                    Prices update from the owner&apos;s menu.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------- Roles ---- */}
        <section
          id="roles"
          className="scroll-mt-20 border-t border-foreground/[0.08] bg-muted/40"
        >
          <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 className="text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-4xl">
                Built for five jobs.
              </h2>
              <p className="max-w-sm text-[15px] leading-7 text-foreground/70">
                Each role signs into its own workspace. The demo opens all of
                them with one account.
              </p>
            </div>

            <ul className="mt-10 divide-y divide-foreground/[0.08] overflow-hidden rounded-xl border border-foreground/[0.08] bg-card">
              {roles.map((r) => (
                <li
                  key={r.role}
                  className="grid gap-1 px-5 py-5 sm:grid-cols-[10rem_1fr] sm:items-baseline sm:gap-6 sm:px-6"
                >
                  <span className="text-[15px] font-semibold">{r.role}</span>
                  <span className="text-[15px] leading-7 text-foreground/70">
                    {r.body}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ----------------------------------------------------- CTA ---- */}
        <section className="border-t border-foreground/[0.08]">
          <div className="mx-auto max-w-2xl px-6 py-24 text-center">
            <h2 className="mx-auto max-w-xl text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-4xl">
              Tomorrow&apos;s rush will feel the same. Today&apos;s can end
              differently.
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-[15px] leading-7 text-foreground/70">
              The demo is a working restaurant — six tables, staff accounts, and
              a service that runs from order to till. Take one order the full
              way and see where the chaos goes.
            </p>
            <div className="mt-8 flex justify-center">
              <Link href="/login?demo=1" className={CTA_GOLD}>
                Open the demo
              </Link>
            </div>
            <p className="mt-6 text-[13px] text-foreground/60">
              No sign-up. Sample data. Works offline.
            </p>
          </div>
        </section>
      </main>

      {/* --------------------------------------------------- Footer ---- */}
      <footer className="border-t border-foreground/[0.08]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <Wordmark />
            <p className="text-[13px] text-foreground/60">
              Made for restaurants in Addis Ababa.
            </p>
          </div>

          <nav className="flex items-center gap-6 text-[14px]">
            <a
              href="#product"
              className={`rounded-md py-2 text-foreground/70 transition-colors hover:text-foreground ${FOCUS}`}
            >
              Product
            </a>
            <a
              href="#menu"
              className={`rounded-md py-2 text-foreground/70 transition-colors hover:text-foreground ${FOCUS}`}
            >
              Menu
            </a>
            <a
              href="#roles"
              className={`rounded-md py-2 text-foreground/70 transition-colors hover:text-foreground ${FOCUS}`}
            >
              Roles
            </a>
            <Link
              href="/login?demo=1"
              className={`rounded-md py-2 text-foreground/70 transition-colors hover:text-foreground ${FOCUS}`}
            >
              Demo
            </Link>
          </nav>

          <p className="text-[13px] text-foreground/60">© {year} MevaPlus</p>
        </div>
      </footer>
    </div>
  );
}
