import BottomNavBar from "../mobile/BottomNavBar";
import TopBar from "../shared/topbar";
import MobileCart from "../mobile/mobileCart";

export default function MobileLayout({ children }) {
  return (
    <div className="flex flex-col h-screen bg-background relative">
      {/* Make main scrollable with padding bottom so content is not hidden behind BottomNavBar */}
      <main className="flex-1 px-2 overflow-auto pb-[72px]">
        {children}
      </main>

      <MobileCart />

      <div className="fixed bottom-0 left-0 right-0">
        <BottomNavBar />
      </div>
    </div>
  );
}
