import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar"

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/authOptions"
import { AppSidebar } from "@/components/owner/sidebar/app-sidebar"

export default async function Layout({ children }) {
  const session = await getServerSession(authOptions)
  const user = session?.user

  return (
    <SidebarProvider>
      <div className="flex w-full h-svh overflow-x-hidden">
       <AppSidebar user={user} />
        <SidebarInset>
          <SidebarTrigger className="m-2" />
          {children}
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}
