import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/authOptions"
import { AppSidebar } from "@/components/owner/sidebar/app-sidebar"


export default async function Layout({ children }) {
  const session = await getServerSession(authOptions)
  const user = session?.user

  return (
    <SidebarProvider>
      <div className="flex w-full h-svh"> {/*  flex layout wrapper */}  
    <AppSidebar user={user} />
        <SidebarInset> {/* Optional: adds padding & styling based on variant */}
          <SidebarTrigger className="m-2" /> {/* Trigger button */}
          {children}
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}
