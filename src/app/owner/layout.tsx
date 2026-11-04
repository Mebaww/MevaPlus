import { cookies } from "next/headers";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/owner/sidebar/app-sidebar";
import {
  SetupBanner,
  type SetupBannerStep,
} from "@/components/owner/onboarding/SetupBanner";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions as AuthOptions);
  const user = session?.user;

  let setupBanner: React.ReactNode = null;

  if (user?.role === "owner" && user.restaurantId) {
    const restaurantId = user.restaurantId;
    const cookieStore = await cookies();
    const dismissed =
      cookieStore.get(`setup-banner-dismissed-${restaurantId}`)?.value === "1";

    if (!dismissed) {
      try {
        const restaurant = await prisma.restaurant.findUnique({
          where: { id: restaurantId },
          select: {
            name: true,
            _count: {
              select: {
                categories: { where: { isDeleted: false } },
                dishes: { where: { isDeleted: false } },
                tables: { where: { isDeleted: false } },
              },
            },
          },
        });

        if (restaurant) {
          const steps: SetupBannerStep[] = [
            {
              label: "Category",
              href: "/owner/setup/categories",
              complete: restaurant._count.categories > 0,
            },
            {
              label: "Dish",
              href: "/owner/setup",
              complete: restaurant._count.dishes > 0,
            },
            {
              label: "Table",
              href: "/owner/setup/tables",
              complete: restaurant._count.tables > 0,
            },
          ];

          if (steps.some((step) => !step.complete)) {
            setupBanner = (
              <SetupBanner
                restaurantId={restaurantId}
                restaurantName={restaurant.name}
                steps={steps}
              />
            );
          }
        }
      } catch (error) {
        // The setup guide is a convenience; never block the owner layout on it.
        console.error("Failed to load setup progress:", error);
      }
    }
  }

  return (
    <SidebarProvider>
      <div className="flex w-full h-svh">
        {/* flex layout wrapper */}
        <AppSidebar user={user} /> {/* The actual sidebar */}
        <SidebarInset>
          {setupBanner}
          {/* Optional: adds padding & styling based on variant */}
          <SidebarTrigger className="m-2" /> {/* Trigger button */}
          {children}
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
