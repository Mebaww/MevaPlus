import { Divide } from "lucide-react";
import BottomNavBar from "../shared/mobile/BottomNavBar";
import TopBar from "../shared/topbar";
import Categories from "../shared/categories";

export default function MobileLayout ({children}) {
    return(
    <div className="flex flex-col h-screen bg-neutral-200/80">
        <main className="flex-1 overflow-y-auto p-3">
            <TopBar/>
            <Categories />
            {children}
        </main>
        <BottomNavBar />
    </div>
    )
}