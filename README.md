# MevaPlus - Restaurant POS System

## Features

### Dashboard (Owner / Manager)
- Interactive **overview dashboard** with charts (revenue trends, orders, popular dishes).
- Revenue growth insights with **timeframe switching** (today, week, month).
- Mini line/area charts in summary cards.
- Top 5 ordered dishes visualization.
- Revenue by order type (dine-in, delivery, takeout).
- Busiest hours and order trends.

### Menu & Ordering
- CRUD for **menu items** and **categories**.
- **Dish availability toggle** (mark as available/unavailable).
- Image upload/selection for dishes (from `/public` or custom upload).
- Support for **direct add-ons** (e.g., extra cheese).
- Support for **modifier groups** with options (e.g., size, crust).
- Structured cart with:
  - Quantity control
  - Add-ons & modifiers
  - Notes per item
  - Table assignment
- Mobile-friendly cart drawer with smooth UX.

### Orders & POS
- Create, edit, and manage orders from POS interface.
- Offline order queueing (syncs when back online).
- Socket events for **cashier notifications** on queued/offline orders.
- Order status tracking (confirmed → preparing → ready).
- Receipt verification.

### Kitchen Management
- Kitchen dashboard for staff:
  - View **confirmed** and **preparing** orders.
  - Update order status to **preparing** or **ready**.
- Real-time updates (with sockets).

### HR & Team Management
- Invite members with **role selection** (Manager, Cashier, Waiter, Kitchen).
- Member status tracking (**pending** / **accepted**).
- Reusable `InviteMembersForm` and `MemberCard` components.
- Role-based access & routing.

### Authentication & Security
- NextAuth (credentials provider) with **Zod validation**.
- Prisma + PostgreSQL for backend integration.
- Secure register/login with auto-login after registration.

### Inventory & Finance (Planned / In Progress)
- Inventory tracking for supplies and ingredients.
- Sales reports & financial insights.
- Discount configuration and subscription management.

---

## Tech Stack
- **Frontend**: Next.js (App Router), React, Tailwind CSS, shadcn/ui  
- **Backend**: Prisma + PostgreSQL  
- **State Management**: Zustand  
- **Charts**: shadcn/ui charts (Recharts)  
- **Auth**: NextAuth (credentials provider)  
- **Real-time**: WebSockets (for cashier & kitchen updates)  

---

## Debugging realtime

The socket server and the Next.js app are two separate deployments that must
agree on three values. If any one of them differs, every device silently shows
**Offline** even though both services are running.

| Value | Where it comes from | Must match |
| --- | --- | --- |
| `NEXT_PUBLIC_SOCKET_URL` | browser bundle, **inlined at build time** | the public socket host |
| `SOCKET_SECRET` | app env + socket env | byte for byte (min 32 chars, **required**) |
| `INTERNAL_BROADCAST_KEY` | app env + socket env | byte for byte |

`SOCKET_SECRET` has **no fallback**. `NEXTAUTH_SECRET` is only used by NextAuth;
it is never used to sign socket tokens. If `SOCKET_SECRET` is missing or shorter
than 32 characters, `/api/socket/token` returns `503` with the reason and the
app's secret fingerprint instead of signing a token the socket service will
reject. Both hosts must set the same explicit value.

### 1. On the device

Open any page with `?socketDebug=1`:

```
https://erp.meva.work/cashier?socketDebug=1
```

A panel appears with the resolved socket URL, the token request result, the
exact `connect_error`, and the full reconnect log. **Copy** puts everything on
the clipboard, including a server-side report. `?socketDebug=0` turns it off
again (the flag is remembered per browser). Set
`NEXT_PUBLIC_SOCKET_DEBUG=1` to enable it for every visitor.

### 2. From the app server

`GET /api/socket/diagnostics` (signed-in users only) returns a report that:

- probes the socket service `/health` from the server,
- compares the app's secret fingerprints with the socket service's,
- performs a **real Socket.IO handshake** with a freshly signed token.

That last check is the decisive one: `rejected: Authentication failed` means the
two deployments hold different secrets, while a transport error means the
browser/URL side is at fault.

### 3. On the socket host

- `GET /health` — liveness plus which variable supplied the secret.
- `GET /diagnostics` with the `x-internal-key` header — fingerprints + config.
- `REALTIME_DEBUG=1` — log every connect, disconnect and rejection in
  production. Handshake failures (bad origin, refused upgrade, rejected token)
  are always logged at `warn` level.

### Common causes

1. `NEXT_PUBLIC_SOCKET_URL` was empty when the frontend was built, so the
   browser connects to the page origin. Changing it requires a **rebuild**, not
   just a redeploy.
2. `SOCKET_SECRET` differs between the two hosts (often a pasted `"quoted"`
   value or a different variable on one side). Dashboards do **not** strip
   quotes the way `.env` loaders do, so re-enter the raw value on both hosts and
   redeploy: existing deployments keep their old environment.
3. The socket host is asleep (free tiers) — the first handshake times out, then
   reconnect succeeds once it wakes.
4. The page is HTTPS but the socket URL is `http://` — mixed content and the
   CSP `connect-src` both block it. Use `https://` (the client upgrades to
   `wss://` automatically).

