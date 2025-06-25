import BottomNavBar from "../mobile/BottomNavBar";
import TopBar from "../shared/topbar";
import Categories from "../shared/categories";
import MobileCart from "../mobile/mobileCart";

export default function MobileLayout({ children }) {
  return (
    <div className="flex flex-col h-screen bg-neutral-50 relative">
      <main className="flex-1 overflow-y-auto p-3">
        {children}
      </main>

      {/* Move floating UI out of scrollable area */}
      <MobileCart />

      <BottomNavBar />
    </div>
  );
}
