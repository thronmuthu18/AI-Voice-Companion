import { Menu, X } from "lucide-react";
import { useState, useEffect } from "react";
import Sidebar from "./Sidebar";

export default function MobileSidebar() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      {/* Mobile Menu Trigger */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        className="
          lg:hidden
          fixed top-3 left-3 z-40
          h-10 w-10 flex items-center justify-center
          rounded-xl galaxy-glass-elevated
          text-slate-700 dark:text-slate-100
          hover:scale-105 active:scale-95 transition
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
        "
      >
        <Menu size={20} />
      </button>

      {/* Backdrop Overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Slide-over Navigation Drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        className={`
          fixed top-0 left-0 z-50 h-full w-72 max-w-[85vw]
          transition-transform duration-300 ease-out lg:hidden
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="relative h-full">
          <Sidebar forceExpanded onNavigate={() => setOpen(false)} />

          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation menu"
            className="
              absolute top-3.5 right-3.5
              h-8 w-8 flex items-center justify-center
              rounded-xl bg-slate-200/70 dark:bg-white/10
              text-slate-700 dark:text-slate-200
              hover:bg-slate-300/80 dark:hover:bg-white/20
              transition
            "
          >
            <X size={18} />
          </button>
        </div>
      </div>
    </>
  );
}
