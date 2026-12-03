import Sidebar from "./Sidebar";
import Header from "./Header";
import MainContent from "./MainContent";
import MobileSidebar from "./MobileSidebar";
import BackgroundScene from "../ui/BackgroundScene";
import type { ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
  noPadding?: boolean;
  noScroll?: boolean;
}

export default function AppShell({
  children,
  noPadding = false,
  noScroll = false,
}: AppShellProps) {
  return (
    <div className="relative flex h-[100dvh] w-full bg-transparent text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Layer A — Galaxy Background */}
      <BackgroundScene />

      {/* Desktop Layered Shell: Layer B (Glass Navigation) + Layer C (Glass Workspace) */}
      <div className="relative z-10 flex flex-1 h-full w-full overflow-hidden lg:p-3 lg:gap-3">
        {/* Layer B — Desktop Translucent Glass Navigation */}
        <div className="hidden lg:flex shrink-0 h-full">
          <Sidebar />
        </div>

        {/* Mobile Drawer Navigation */}
        <MobileSidebar />

        {/* Layer C — Main Glass Workspace */}
        <div
          className="
            flex flex-1 flex-col min-w-0 h-full overflow-hidden
            lg:rounded-3xl
            galaxy-glass
          "
        >
          <Header />

          <MainContent noPadding={noPadding} noScroll={noScroll}>
            {children}
          </MainContent>
        </div>
      </div>
    </div>
  );
}
