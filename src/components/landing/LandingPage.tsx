import Link from "next/link";
import { ModeToggle } from "@/components/mode-toggle";
import { DEMO_MODE } from "@/lib/demo";

const capabilities = [
  {
    index: "01",
    title: "Orders that keep up",
    body: "Build carts with modifiers and notes, send them to the kitchen, and keep table state in sync across every device.",
  },
  {
    index: "02",
    title: "A kitchen that can see",
    body: "Tickets arrive the moment they are confirmed. Staff move them from preparing to ready without shouting across the pass.",
  },
  {
    index: "03",
    title: "Books that close",
    body: "Cashiers verify visits, take payment, and release tables. Owners get revenue, hours, and dish performance without a spreadsheet.",
  },
];

const workspaces = [
  {
    role: "Owner",
    body: "Revenue, order trends, dish performance, team access, and menu setup.",
  },
  {
    role: "Manager",
    body: "Menu, tables, add-ons, and the day-to-day view of the floor.",
  },
  {
    role: "Waiter",
    body: "Open tables, take orders, add notes, and send to the kitchen.",
  },
  {
    role: "Kitchen",
    body: "Live tickets with clear status changes and no paper rail.",
  },
  {
    role: "Cashier",
    body: "Verify visits, accept payment, and close tables cleanly.",
  },
];

function ProductPreview() {
  const bars = [42, 58, 46, 72, 64, 88, 76];

  return (
    <div className="relative">
      <div className="rounded-xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <p className="text-sm font-medium">Overview</p>
            <p className="text-xs text-muted-foreground">Demo Restaurant</p>
          </div>
          <span className="rounded-md border px-2 py-1 text-[11px] text-muted-foreground">
            This week
          </span>
        </div>

        <div className="grid grid-cols-2 divide-x border-b">
          <div className="px-5 py-4">
            <p className="text-xs text-muted-foreground">Revenue</p>
            <p className="mt-2 whitespace-nowrap text-xl font-semibold tracking-tight sm:text-2xl">
              ETB 128,450
            </p>
            <p className="mt-1 text-xs text-primary">+12.4% from last week</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-muted-foreground">Orders</p>
            <p className="mt-2 whitespace-nowrap text-xl font-semibold tracking-tight sm:text-2xl">
              1,284
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Across 6 tables</p>
          </div>
        </div>

        <div className="px-5 py-5">
          <div className="flex items-end gap-2">
            {bars.map((height, index) => (
              <div
                key={index}
                className={`w-full rounded-sm ${
                  index === bars.length - 2 ? "bg-secondary" : "bg-primary/85"
                }`}
                style={{ height: `${height}px` }}
              />
            ))}
          </div>
          <div className="mt-3 flex justify-between text-[10px] text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
        </div>

        <div className="border-t">
          {[
            { table: "T3", items: "2 items", status: "Preparing" },
            { table: "T1", items: "4 items", status: "Ready" },
            { table: "Delivery", items: "1 item", status: "Paid" },
          ].map((order) => (
            <div
              key={order.table}
              className="flex items-center justify-between border-b px-5 py-3 text-sm last:border-b-0"
            >
              <div className="flex items-center gap-3">
                <span className="font-medium">{order.table}</span>
                <span className="text-xs text-muted-foreground">
                  {order.items}
                </span>
              </div>
              <span
                className={`rounded-md px-2 py-1 text-[11px] ${
                  order.status === "Paid"
                    ? "bg-primary/10 text-primary"
                    : order.status === "Ready"
                      ? "bg-muted text-foreground"
                      : "bg-secondary/25 text-foreground"
                }`}
              >
                {order.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            MevaPlus
          </Link>

          <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <a href="#product" className="transition hover:text-foreground">
              Product
            </a>
            <a href="#workspaces" className="transition hover:text-foreground">
              Workspaces
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <ModeToggle />
            <Link
              href="/login?demo=1"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              Open demo
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-14 px-6 pt-16 pb-20 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pt-24">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">
              Restaurant operations
            </p>
            <h1 className="mt-5 max-w-[34rem] text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
              One system for the floor, the kitchen, and the till.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              MevaPlus connects tables, orders, kitchen tickets, payments, and
              reporting. Your team works from the same live picture instead of
              four disconnected screens.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="/login?demo=1"
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              >
                Enter the live demo
              </Link>
              <a
                href="#product"
                className="rounded-lg border px-5 py-2.5 text-sm font-medium transition hover:bg-muted"
              >
                See what is inside
              </a>
            </div>

            {DEMO_MODE && (
              <p className="mt-5 text-sm text-muted-foreground">
                No sign-up required. The demo runs on prepared sample data.
              </p>
            )}
          </div>

          <ProductPreview />
        </section>

        <section id="product" className="border-t">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Built around a normal service, not a demo script.
              </h2>
              <p className="mt-4 text-muted-foreground">
                Every screen exists because a shift needs it. Open a table, send
                the order, move the ticket, take the payment, and read the day
                afterwards.
              </p>
            </div>

            <div className="mt-12 grid gap-10 border-t pt-10 md:grid-cols-3">
              {capabilities.map((item) => (
                <div key={item.index}>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {item.index}
                  </p>
                  <h3 className="mt-3 text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="workspaces" className="border-t bg-card">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  One workspace per role.
                </h2>
                <p className="mt-4 text-muted-foreground">
                  Permissions decide what each person sees. The demo lets you
                  open every role from one account.
                </p>
              </div>
              <Link
                href="/login?demo=1"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Open the demo
              </Link>
            </div>

            <div className="mt-10 border-t">
              {workspaces.map((workspace) => (
                <div
                  key={workspace.role}
                  className="grid gap-2 border-b py-5 sm:grid-cols-[140px_1fr] sm:items-center sm:gap-8"
                >
                  <p className="font-medium">{workspace.role}</p>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {workspace.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="rounded-xl bg-[#03513e] px-8 py-12 text-white sm:px-12">
              <div className="flex flex-wrap items-end justify-between gap-8">
                <div className="max-w-xl">
                  <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                    Look around before you talk to anyone.
                  </h2>
                  <p className="mt-4 text-sm leading-6 text-white/70">
                    The demo is a working restaurant with a menu, tables, orders,
                    and staff accounts. Open it, place an order, and move it
                    through the pass.
                  </p>
                </div>
                <Link
                  href="/login?demo=1"
                  className="rounded-lg bg-white px-5 py-2.5 text-sm font-medium text-[#03513e] transition hover:bg-white/90"
                >
                  Enter the demo
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground">
          <p>MevaPlus</p>
          <p>{year}</p>
        </div>
      </footer>
    </div>
  );
}
