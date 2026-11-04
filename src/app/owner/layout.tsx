import { Suspense } from "react";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/owner/sidebar/app-sidebar";
import { OwnerSetupBanner } from "@/components/owner/onboarding/OwnerSetupBanner";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions as AuthOptions);
  const user = session?.user;

  return (
    <SidebarProvider>
      <div className="flex w-full h-svh">
        {/* flex layout wrapper */}
        <AppSidebar user={user} /> {/* The actual sidebar */}
        <SidebarInset>
          {user?.role === "owner" && user.restaurantId && (
            <Suspense fallback={null}>
              <OwnerSetupBanner restaurantId={user.restaurantId} />
            </Suspense>
          )}
          {/* Optional: adds padding & styling based on variant */}
          <SidebarTrigger className="m-2" /> {/* Trigger button */}
          {children}
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
