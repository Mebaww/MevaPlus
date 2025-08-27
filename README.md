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
