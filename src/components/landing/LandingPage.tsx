"use client";

import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Clock,
  CheckCircle2,
  Flame,
  Receipt,
  UtensilsCrossed,
  TrendingUp,
} from "lucide-react";

import { ModeToggle } from "@/components/mode-toggle";
import { DEMO_MODE } from "@/lib/demo";

/* Chart & UI */
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { useMounted } from "@/hooks/use-mounted";
import { formatMoney } from "@/lib/money";

/* Actual MevaPlus Components */
import DashBoardCards from "@/components/admin/shared/dashboard/dashboardCard";

import type { TableStatus } from "@/types/pos";

/* ------------------------------------------------------------------ */
/* Chart Configuration & Mock Data Matching Actual App               */
/* ------------------------------------------------------------------ */

const chartConfig: ChartConfig = {
  dineIn: { label: "Dine In", color: "var(--color-chart-1)" },
  delivery: { label: "Delivery", color: "var(--color-chart-2)" },
  total: { label: "Total Revenue", color: "var(--color-chart-3)" },
};

const sampleChartData = [
  { label: "Mon", dineIn: 8600, delivery: 2200, total: 10800 },
  { label: "Tue", dineIn: 7900, delivery: 2000, total: 9900 },
  { label: "Wed", dineIn: 9800, delivery: 2600, total: 12400 },
  { label: "Thu", dineIn: 9300, delivery: 2500, total: 11800 },
  { label: "Fri", dineIn: 12400, delivery: 3700, total: 16100 },
  { label: "Sat", dineIn: 13600, delivery: 4000, total: 17600 },
  { label: "Sun", dineIn: 11000, delivery: 3000, total: 14000 },
];

/* ------------------------------------------------------------------ */
/* Mock Data                                                           */
/* ------------------------------------------------------------------ */

const floorTables = [
  {
    id: 1,
    name: "T1",
    capacity: 4,
    shape: "square",
    status: "available" as TableStatus,
    visits: [],
  },
  {
    id: 2,
    name: "T2",
    capacity: 4,
    shape: "square",
    status: "on_dine" as TableStatus,
    visits: [
      {
        id: 101,
        status: "active" as const,
        orders: [
          {
            id: 301,
            createdAt: new Date().toISOString(),
            status: "preparing" as const,
            type: "dine_in" as const,
            guests: 3,
            userId: 1,
            restaurantId: 1,
            total: 2600,
            items: [
              { id: 1, name: "Shekla Tibs", quantity: 2, totalPrice: 2500 },
              { id: 2, name: "Buna", quantity: 2, totalPrice: 120 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 3,
    name: "T3",
    capacity: 6,
    shape: "square",
    status: "on_dine" as TableStatus,
    visits: [
      {
        id: 102,
        status: "billing" as const,
        orders: [
          {
            id: 302,
            createdAt: new Date().toISOString(),
            status: "served" as const,
            type: "dine_in" as const,
            guests: 4,
            userId: 1,
            restaurantId: 1,
            total: 2700,
            items: [
              { id: 3, name: "Kitfo Special", quantity: 2, totalPrice: 2000 },
              { id: 4, name: "Shiro Tegamino", quantity: 2, totalPrice: 700 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 4,
    name: "T4",
    capacity: 2,
    shape: "circle",
    status: "available" as TableStatus,
    visits: [],
  },
  {
    id: 5,
    name: "T5",
    capacity: 4,
    shape: "square",
    status: "on_dine" as TableStatus,
    visits: [
      {
        id: 103,
        status: "active" as const,
        orders: [
          {
            id: 303,
            createdAt: new Date().toISOString(),
            status: "ordered" as const,
            type: "dine_in" as const,
            guests: 2,
            userId: 1,
            restaurantId: 1,
            total: 1380,
            items: [
              { id: 5, name: "Doro Wot", quantity: 1, totalPrice: 1100 },
              { id: 6, name: "Ferfir", quantity: 1, totalPrice: 280 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 6,
    name: "T6",
    capacity: 8,
    shape: "square",
    status: "on_dine" as TableStatus,
    visits: [
      {
        id: 104,
        status: "paid" as const,
        orders: [
          {
            id: 304,
            createdAt: new Date().toISOString(),
            status: "completed" as const,
            type: "dine_in" as const,
            guests: 6,
            userId: 1,
            restaurantId: 1,
            total: 3100,
            items: [
              { id: 7, name: "Beyaynet Fasting", quantity: 4, totalPrice: 1800 },
            ],
          },
        ],
      },
    ],
  },
];

const featuredDishes = [
  {
    dishId: 1,
    name: "Shekla Tibs",
    category: "Specialty",
    price: 1250,
    image: "/images/avif/sheklatibs.avif",
    isFasting: false,
  },
  {
    dishId: 2,
    name: "Kitfo Special",
    category: "Signature",
    price: 1000,
    image: "/images/avif/kitfo.avif",
    isFasting: false,
  },
  {
    dishId: 3,
    name: "Shiro Tegamino",
    category: "Traditional",
    price: 350,
    image: "/images/avif/shiro.avif",
    isFasting: true,
  },
  {
    dishId: 4,
    name: "Beyaynet Fasting",
    category: "Platter",
    price: 450,
    image: "/images/avif/beyaynet.avif",
    isFasting: true,
  },
];

export default function LandingPage() {
  const year = new Date().getFullYear();
  const mounted = useMounted();

  return (
    <div className="min-h-screen bg-background font-sans text-foreground antialiased">
      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-lg font-bold tracking-tight text-foreground">
            MevaPlus
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
            <a href="#floor" className="transition-colors hover:text-foreground">Floor</a>
            <a href="#kitchen" className="transition-colors hover:text-foreground">Kitchen</a>
            <a href="#till" className="transition-colors hover:text-foreground">Cashier</a>
            <a href="#closeout" className="transition-colors hover:text-foreground">Analytics</a>
            <a href="#menu" className="transition-colors hover:text-foreground">Menu</a>
          </nav>

          <div className="flex items-center gap-3">
            <ModeToggle />
            <Link
              href="/login?demo=1"
              className="rounded-md bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground transition hover:opacity-90"
            >
              Open Demo
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid min-h-[calc(100vh-56px)] grid-cols-1 items-center gap-10 py-16 lg:grid-cols-2 lg:gap-16 lg:py-0">

              {/* Left — copy */}
              <div className="space-y-6 lg:py-24">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Restaurant Management & Analytics
                </p>

                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl xl:text-[3.25rem] leading-[1.1]">
                  The cheat code<br />
                  <span className="text-primary">for your restaurant.</span>
                </h1>

                <p className="max-w-md text-base text-muted-foreground leading-relaxed">
                  Know your peak hours, your best dish, your slowest item, and your daily revenue — all from one place. Run the floor, the kitchen, and the till without missing a thing.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/login?demo=1"
                    className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition hover:opacity-90"
                  >
                    Try the demo
                    <ArrowRight size={15} />
                  </Link>
                  <a
                    href="#floor"
                    className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline transition-colors"
                  >
                    See how it works
                  </a>
                </div>

                {DEMO_MODE && (
                  <p className="text-xs text-muted-foreground">
                    No sign-up · Preloaded sample restaurant
                  </p>
                )}

                {/* Feature list */}
                <div className="flex flex-wrap gap-x-6 gap-y-3 border-t border-border pt-6">
                  {[
                    "Peak ordering hours",
                    "Most & least ordered dish",
                    "Revenue by day",
                    "Floor management",
                    "Real-time kitchen display",
                    "Instant checkout",
                  ].map((item) => (
                    <span key={item} className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <CheckCircle2 size={13} className="text-primary shrink-0" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              {/* Right — dashboard preview */}
              <div className="lg:py-12 xl:py-16">
                <div className="rounded-xl border border-border bg-card overflow-hidden">
                  {/* Header */}
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-card-foreground">Owner Dashboard</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Last 7 days</p>
                    </div>
                    <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live
                    </span>
                  </div>

                  {/* Stat cards — 2x2 grid for proper fit */}
                  <div className="grid grid-cols-2 gap-2.5 p-4">
                    {/* Revenue */}
                    <div className="rounded-lg border border-border bg-card p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-muted-foreground">Total Revenue (7d)</span>
                        <TrendingUp size={13} className="text-emerald-600 shrink-0" />
                      </div>
                      <div className="mt-2">
                        <p className="text-lg sm:text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                          92,600 ETB
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">Dine-in and delivery</p>
                      </div>
                    </div>

                    {/* Growth */}
                    <div className="rounded-lg border border-border bg-card p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-muted-foreground">Revenue Growth</span>
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                          +8.2%
                        </span>
                      </div>
                      <div className="mt-2">
                        <p className="text-lg sm:text-xl font-bold tracking-tight text-foreground">+8.2%</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">vs previous period</p>
                      </div>
                    </div>

                    {/* Peak Hour */}
                    <div className="rounded-lg border border-border bg-card p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-muted-foreground">Peak Ordering Hour</span>
                        <Clock size={13} className="text-muted-foreground shrink-0" />
                      </div>
                      <div className="mt-2">
                        <p className="text-lg sm:text-xl font-bold tracking-tight text-foreground">12–2 PM</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">Most active window</p>
                      </div>
                    </div>

                    {/* Most Ordered Dish */}
                    <div className="rounded-lg border border-border bg-card p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-muted-foreground">Most Ordered Dish</span>
                        <UtensilsCrossed size={13} className="text-muted-foreground shrink-0" />
                      </div>
                      <div className="mt-2">
                        <p className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">Shekla Tibs</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">142 items sold</p>
                      </div>
                    </div>
                  </div>

                  {/* Chart — styled identically to the actual app chart */}
                  <div className="border-t border-border p-4">
                    <div className="flex items-center justify-between mb-3 text-xs">
                      <div>
                        <p className="font-semibold text-foreground">Revenue - Interactive</p>
                        <p className="text-[11px] text-muted-foreground">Showing total revenue grouped by day</p>
                      </div>
                      <span className="text-[11px] font-medium border border-border px-2 py-0.5 rounded text-muted-foreground">
                        Last 7 days
                      </span>
                    </div>

                    {mounted ? (
                      <ChartContainer config={chartConfig} className="h-[210px] w-full">
                        <AreaChart data={sampleChartData}>
                          <defs>
                            <linearGradient id="heroFillDelivery" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="15%" stopColor="var(--color-chart-2)" stopOpacity={0.8} />
                              <stop offset="95%" stopColor="var(--color-chart-2)" stopOpacity={0.1} />
                            </linearGradient>
                            <linearGradient id="heroFillDineIn" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.8} />
                              <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0.1} />
                            </linearGradient>
                            <linearGradient id="heroFillTotal" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="var(--color-chart-3)" stopOpacity={0.8} />
                              <stop offset="95%" stopColor="var(--color-chart-3)" stopOpacity={0.1} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid vertical={false} />
                          <XAxis
                            dataKey="label"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                          />
                          <YAxis
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                            domain={[0, "auto"]}
                            width={32}
                          />
                          <ChartTooltip
                            cursor={false}
                            content={
                              <ChartTooltipContent
                                indicator="dot"
                                nameKey={{
                                  dineIn: "Dine In",
                                  delivery: "Delivery",
                                  total: "Total Revenue",
                                }}
                                valueFormatter={(value) => formatMoney(value as number | string)}
                              />
                            }
                          />
                          <Area
                            dataKey="dineIn"
                            type="monotone"
                            fill="url(#heroFillDineIn)"
                            stroke="var(--color-chart-1)"
                            strokeWidth={2}
                          />
                          <Area
                            dataKey="delivery"
                            type="monotone"
                            fill="url(#heroFillDelivery)"
                            stroke="var(--color-chart-2)"
                            strokeWidth={2}
                          />
                          <Area
                            dataKey="total"
                            type="monotone"
                            fill="url(#heroFillTotal)"
                            stroke="var(--color-chart-3)"
                            strokeWidth={2}
                          />
                          <ChartLegend content={<ChartLegendContent />} />
                        </AreaChart>
                      </ChartContainer>
                    ) : (
                      <div className="h-[210px] w-full flex items-center justify-center text-xs text-muted-foreground">
                        Loading revenue chart…
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* Floor */}
        <section id="floor" className="border-t border-border py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">

              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Clock size={13} />
                  <span>Floor View</span>
                </div>

                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl leading-snug">
                  See every table at a glance.
                </h2>

                <p className="text-base text-muted-foreground">
                  Staff know which tables are active, waiting, or ready to pay — without asking anyone.
                </p>

                <ul className="pt-1 space-y-2">
                  {[
                    "Color-coded table states, updated live",
                    "Active order count on each table",
                    "Billing request shows the moment a guest asks",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-foreground">
                      <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center justify-between border-b border-border pb-3 mb-5">
                    <div>
                      <p className="text-sm font-semibold text-card-foreground">Floor Overview</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Main Hall · 6 Tables</p>
                    </div>
                    <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Live
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {floorTables.map((table) => {
                      const visit = table.visits?.[0];
                      const status = visit?.status;
                      const isAvailable = table.status === "available";
                      const isBilling = status === "billing";
                      const isPaid = status === "paid";

                      const dotColor = isPaid
                        ? "bg-emerald-500"
                        : isBilling
                          ? "bg-amber-500"
                          : isAvailable
                            ? "bg-green-500"
                            : "bg-blue-500";

                      const label = isPaid
                        ? "Paid"
                        : isBilling
                          ? "Billing"
                          : isAvailable
                            ? "Available"
                            : "In Use";

                      const labelColor = isPaid
                        ? "text-emerald-700 dark:text-emerald-400"
                        : isBilling
                          ? "text-amber-700 dark:text-amber-400"
                          : isAvailable
                            ? "text-green-700 dark:text-green-400"
                            : "text-blue-700 dark:text-blue-400";

                      const activeOrders = visit?.orders?.length ?? 0;

                      return (
                        <div key={table.id} className="rounded-xl border border-border bg-card p-3 select-none">
                          <div
                            className={`w-16 h-16 mx-auto flex flex-col items-center justify-center ${table.shape === "circle" ? "rounded-full" : "rounded-lg"} bg-muted`}
                          >
                            <p className="font-bold text-base text-foreground">{table.name}</p>
                            {table.capacity && (
                              <p className="text-[10px] text-muted-foreground">×{table.capacity}</p>
                            )}
                          </div>
                          <div className="mt-2 flex items-center justify-center gap-1.5">
                            <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                            <span className={`text-[11px] font-medium ${labelColor}`}>{label}</span>
                          </div>
                          {activeOrders > 0 && (
                            <p className="mt-0.5 text-center text-[10px] text-muted-foreground">{activeOrders} order{activeOrders > 1 ? "s" : ""}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-500" /> Available
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> In Use
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Billing
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* Kitchen */}
        <section id="kitchen" className="border-t border-border bg-muted/30 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">

              <div className="order-2 lg:order-1 lg:col-span-6">
                <div className="rounded-xl border border-border bg-card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-card-foreground">Kitchen Display</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Active orders</p>
                    </div>
                    <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                      Sizzler Grill
                    </span>
                  </div>

                  <div className="p-4">
                    <div className="rounded-lg border border-border p-4 space-y-3 bg-muted/20">
                      {/* Ticket header */}
                      <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold border border-border px-2 py-0.5 rounded text-foreground bg-card">
                              Table T3
                            </span>
                            <span className="text-xs text-muted-foreground font-mono">
                              #408
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            4 guests · 2 items
                          </p>
                        </div>
                        <span className="text-xs font-mono font-medium text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                          6 min ago
                        </span>
                      </div>

                      {/* Ticket items */}
                      <div className="space-y-2.5 text-sm">
                        <div className="border-b border-border pb-2">
                          <div className="flex items-start justify-between">
                            <span className="font-semibold text-foreground">Kitfo Special</span>
                            <span className="text-xs font-bold bg-muted px-1.5 py-0.5 rounded">×2</span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground bg-muted/60 px-2 py-1 rounded">
                            <span className="font-medium text-foreground">Note:</span> No mitmita, extra ayib on side
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Style: Leb-leb (Warm) · Add-on: Extra Enjera ×2
                          </p>
                        </div>

                        <div>
                          <div className="flex items-start justify-between">
                            <span className="font-semibold text-foreground">Shiro Tegamino</span>
                            <span className="text-xs font-bold bg-muted px-1.5 py-0.5 rounded">×2</span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground bg-muted/60 px-2 py-1 rounded">
                            <span className="font-medium text-foreground">Note:</span> Hot clay stove, serve fast
                          </p>
                        </div>
                      </div>

                      {/* Ready button mockup */}
                      <div className="pt-2 border-t border-border">
                        <div className="w-full py-2 rounded-md bg-primary text-primary-foreground text-center text-xs font-semibold select-none">
                          Mark as Ready
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="order-1 lg:order-2 lg:col-span-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Flame size={13} />
                  <span>Kitchen</span>
                </div>

                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl leading-snug">
                  Modifications never get lost.
                </h2>

                <p className="text-base text-muted-foreground">
                  Every special request and add-on is printed right on the order. Timers flag anything sitting too long.
                </p>

                <ul className="pt-1 space-y-2">
                  {[
                    "Notes and modifiers visible on every item",
                    "Timer turns red after 10 minutes",
                    "One tap to mark ready and alert the waiter",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-foreground">
                      <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

            </div>
          </div>
        </section>

        {/* Cashier */}
        <section id="till" className="border-t border-border py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">

              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Receipt size={13} />
                  <span>Cashier</span>
                </div>

                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl leading-snug">
                  Close a table in seconds.
                </h2>

                <p className="text-base text-muted-foreground">
                  The full itemized bill is already there. No math, no running back and forth — just settle and release the table.
                </p>

                <ul className="pt-1 space-y-2">
                  {[
                    "Itemized bill ready the moment guests ask",
                    "Cash, Telebirr, and CBE Birr supported",
                    "Table frees up automatically after payment",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-foreground">
                      <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-xl border border-border bg-card overflow-hidden">
                  {/* Header */}
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-card-foreground">Cashier</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Pending settlements</p>
                    </div>
                    <span className="text-xs font-medium text-primary">Till #1</span>
                  </div>

                  {/* Bill card */}
                  <div className="p-4">
                    <div className="rounded-lg border border-border overflow-hidden">
                      {/* Bill header */}
                      <div className="flex items-center justify-between bg-muted/40 px-3 py-2.5">
                        <span className="text-sm font-semibold text-foreground">Table T3</span>
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded">
                          billing
                        </span>
                      </div>

                      {/* Line items */}
                      <div className="divide-y divide-border">
                        {[
                          { name: "Kitfo Special", qty: 2, price: "2,000.00", note: "Modifier: Leb-leb · Add-on: Extra Enjera ×2" },
                          { name: "Shiro Tegamino", qty: 2, price: "700.00", note: null },
                        ].map((item) => (
                          <div key={item.name} className="px-3 py-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-sm text-foreground">
                                <span className="font-bold">{item.qty}x</span> {item.name}
                              </span>
                              <span className="text-sm text-foreground font-medium">{item.price} Birr</span>
                            </div>
                            {item.note && (
                              <p className="mt-0.5 text-xs text-muted-foreground">{item.note}</p>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Total + action */}
                      <div className="flex items-center justify-between border-t border-border bg-muted/20 px-3 py-3">
                        <span className="text-sm font-bold text-foreground">Total: 2,700.00 Birr</span>
                        <button
                          type="button"
                          className="rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
                        >
                          Mark as Paid
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* Analytics */}
        <section id="closeout" className="border-t border-border bg-muted/30 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">

            {/* Copy */}
            <div className="max-w-xl space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <TrendingUp size={13} />
                <span>Analytics</span>
              </div>

              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl leading-snug">
                Know how your day went.
              </h2>

              <p className="text-base text-muted-foreground">
                Revenue, top dishes, and peak hours — all tracked automatically. No spreadsheets, no guesswork.
              </p>

              <ul className="pt-1 space-y-2">
                {[
                  "Cash drawer balances itself at close",
                  "Peak hours and best-selling dishes tracked",
                  "Revenue split by dine-in and delivery",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-foreground">
                    <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Full-width dashboard visual */}
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-5 py-3">
                <div>
                  <p className="text-sm font-semibold text-card-foreground">Owner Dashboard</p>
                  <p className="text-xs text-muted-foreground mt-0.5">7-day overview</p>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">Balanced</span>
              </div>

              <div className="p-5 space-y-5">
                <DashBoardCards
                  timeRange="7d"
                  totalRevenue={92600}
                  growth={8.2}
                  peakOrderingHour="12:00 PM - 2:00 PM"
                  topDish={{ label: "Shekla Tibs", quantity: 142 }}
                />

                {/* Interactive Revenue Chart matching actual app ChartArea */}
                <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4 border-b border-border pb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">Revenue - Interactive</h4>
                      <p className="text-xs text-muted-foreground">Showing total revenue grouped by day</p>
                    </div>
                    <span className="text-xs font-medium border border-border px-2.5 py-1 rounded text-muted-foreground w-max">
                      Last 7 days
                    </span>
                  </div>

                  {mounted ? (
                    <ChartContainer config={chartConfig} className="h-[280px] w-full">
                      <AreaChart data={sampleChartData}>
                        <defs>
                          <linearGradient id="analyticsFillDelivery" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="15%" stopColor="var(--color-chart-2)" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="var(--color-chart-2)" stopOpacity={0.1} />
                          </linearGradient>
                          <linearGradient id="analyticsFillDineIn" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0.1} />
                          </linearGradient>
                          <linearGradient id="analyticsFillTotal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--color-chart-3)" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="var(--color-chart-3)" stopOpacity={0.1} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} />
                        <XAxis
                          dataKey="label"
                          tickLine={false}
                          axisLine={false}
                          tickMargin={10}
                        />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(v: number) => `ETB ${Number(v || 0).toLocaleString()}`}
                          domain={[0, "auto"]}
                        />
                        <ChartTooltip
                          cursor={false}
                          content={
                            <ChartTooltipContent
                              indicator="dot"
                              nameKey={{
                                dineIn: "Dine In",
                                delivery: "Delivery",
                                total: "Total Revenue",
                              }}
                              valueFormatter={(value) => formatMoney(value as number | string)}
                            />
                          }
                        />
                        <Area
                          dataKey="dineIn"
                          type="monotone"
                          fill="url(#analyticsFillDineIn)"
                          stroke="var(--color-chart-1)"
                          strokeWidth={2}
                        />
                        <Area
                          dataKey="delivery"
                          type="monotone"
                          fill="url(#analyticsFillDelivery)"
                          stroke="var(--color-chart-2)"
                          strokeWidth={2}
                        />
                        <Area
                          dataKey="total"
                          type="monotone"
                          fill="url(#analyticsFillTotal)"
                          stroke="var(--color-chart-3)"
                          strokeWidth={2}
                        />
                        <ChartLegend content={<ChartLegendContent />} />
                      </AreaChart>
                    </ChartContainer>
                  ) : (
                    <div className="h-[280px] w-full flex items-center justify-center text-xs text-muted-foreground">
                      Loading interactive revenue chart…
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* Menu */}
        <section id="menu" className="border-t border-border py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl space-y-3 mb-10">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <UtensilsCrossed size={13} />
                <span>Menu</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Built for Ethiopian dining.
              </h2>
              <p className="text-base text-muted-foreground">
                Fasting menus, shared platters, clay pot dishes, custom spice notes — it&apos;s all handled.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {featuredDishes.map((dish) => (
                <div
                  key={dish.dishId}
                  className="rounded-xl border border-border bg-card overflow-hidden flex flex-col text-sm"
                >
                  <div className="relative w-full h-32 sm:h-36 bg-muted">
                    <Image
                      src={dish.image}
                      alt={dish.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="p-3 flex flex-col gap-1.5 flex-grow">
                    <div className="flex items-start justify-between gap-1">
                      <p className="font-semibold text-card-foreground text-sm leading-tight">
                        {dish.name}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{dish.category}</span>
                      <span
                        className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                          dish.isFasting
                            ? "bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20"
                            : "bg-muted text-muted-foreground border border-border"
                        }`}
                      >
                        {dish.isFasting ? "Fasting" : "Regular"}
                      </span>
                    </div>
                    <div className="mt-auto pt-2 border-t border-border">
                      <span className="font-bold text-sm text-foreground">
                        {dish.price.toLocaleString()} Birr
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-border py-20 sm:py-28">
          <div className="mx-auto max-w-2xl px-4 text-center sm:px-6">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl leading-tight">
              Try it right now.
            </h2>

            <p className="mx-auto mt-4 max-w-md text-base text-muted-foreground">
              No sign-up needed. Take a table from order to payment and see how it works.
            </p>

            <div className="mt-8 flex justify-center">
              <Link
                href="/login?demo=1"
                className="inline-flex items-center gap-2 rounded-md bg-accent px-8 py-3 text-base font-semibold text-accent-foreground transition hover:opacity-90"
              >
                Open Demo Restaurant
                <ArrowRight size={16} />
              </Link>
            </div>

            <p className="mt-3 text-xs text-muted-foreground">
              Preloaded with a working sample restaurant · Works in any browser
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <span className="text-base font-bold tracking-tight text-foreground">
              MevaPlus
            </span>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Restaurant POS · Addis Ababa
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-muted-foreground">
            <a href="#floor" className="hover:text-foreground">Floor</a>
            <a href="#kitchen" className="hover:text-foreground">Kitchen</a>
            <a href="#till" className="hover:text-foreground">Cashier</a>
            <a href="#closeout" className="hover:text-foreground">Analytics</a>
            <a href="#menu" className="hover:text-foreground">Menu</a>
            <Link href="/login?demo=1" className="text-primary hover:underline">Demo</Link>
          </nav>

          <p className="text-xs text-muted-foreground">© {year} MevaPlus</p>
        </div>
      </footer>
    </div>
  );
}
