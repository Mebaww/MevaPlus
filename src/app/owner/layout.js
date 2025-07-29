import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/owner/sidebar/app-sidebar"

export default function Layout({ children }) {
  
  return (
    <SidebarProvider>
      <div className="flex w-full h-svh"> {/*  flex layout wrapper */}
        
        <AppSidebar /> {/* The actual sidebar */}
        <SidebarInset> {/* Optional: adds padding & styling based on variant */}
          <SidebarTrigger className="m-2" /> {/* Trigger button */}
          {children}
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}
