import { Search, Settings, Sun, Moon, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useChatStore } from "../../stores/chat.store";
import { useAuthStore } from "../../stores/auth.store";

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentChat, searchQuery, setSearchQuery } = useChatStore();
  const user = useAuthStore((state) => state.user);

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("champai_theme") || "dark";
  });

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("champai_theme", nextTheme);
  };

  let title = "New Conversation";
  let subtitle = "Champ.ai";

  if (location.pathname === "/settings") {
    title = "Settings";
    subtitle = "Appearance, voice, and account preferences";
  } else if (location.pathname === "/profile") {
    title = "Profile";
    subtitle = "Account details and session";
  } else if (location.pathname === "/pricing") {
    title = "Subscription";
    subtitle = "Plan limits and usage overview";
  } else if (
    currentChat &&
    (location.pathname === "/chat" ||
      location.pathname === "/pinned" ||
      location.pathname === "/archived")
  ) {
    title = currentChat.title;
    subtitle = currentChat.isPinned
      ? "Pinned Conversation"
      : currentChat.isArchived
      ? "Archived Conversation"
      : "Active Conversation";
  }

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : "U";

  return (
    <header
      className="
        h-16 shrink-0
        border-b border-slate-200/50 dark:border-white/10
        bg-white/30 dark:bg-slate-950/25
        backdrop-blur-md
        pl-16 pr-4 lg:px-6
        flex items-center justify-between gap-3
        z-30
      "
    >
      {/* Left: Title & Status */}
      <div className="flex-1 min-w-0">
        <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
          {title}
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {subtitle}
        </p>
      </div>

      {/* Center: Conversation Search */}
      <div className="hidden md:flex items-center w-64 lg:w-80">
        <div
          className="
            flex items-center gap-2.5 w-full
            rounded-xl
            bg-white/45 dark:bg-white/[0.06]
            border border-slate-300/60 dark:border-white/10
            focus-within:border-blue-400/60 focus-within:ring-2 focus-within:ring-blue-500/20
            px-3 py-1.5 transition
          "
        >
          <Search size={15} className="text-slate-400 dark:text-slate-400 shrink-0" />
          <input
            type="text"
            aria-label="Filter conversations"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="
              w-full bg-transparent outline-none text-xs sm:text-sm
              text-slate-800 dark:text-white
              placeholder:text-slate-400 dark:placeholder:text-slate-500
            "
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Right: Functional Quick Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="
            p-2 rounded-xl
            text-slate-600 dark:text-slate-300
            hover:bg-white/50 dark:hover:bg-white/10
            hover:text-slate-900 dark:hover:text-white
            transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
          "
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button
          type="button"
          onClick={() => navigate("/settings")}
          aria-label="Open settings"
          title="Settings"
          className="
            p-2 rounded-xl
            text-slate-600 dark:text-slate-300
            hover:bg-white/50 dark:hover:bg-white/10
            hover:text-slate-900 dark:hover:text-white
            transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
          "
        >
          <Settings size={18} />
        </button>

        <button
          type="button"
          onClick={() => navigate("/profile")}
          aria-label="Open profile"
          title={user?.name || "Profile"}
          className="
            h-9 w-9 rounded-full
            bg-gradient-to-br from-blue-600 to-indigo-600
            hover:from-blue-500 hover:to-indigo-500
            flex items-center justify-center
            text-white font-bold text-sm
            shadow-md shadow-blue-600/20 border border-white/20
            transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
          "
        >
          {userInitial}
        </button>
      </div>
    </header>
  );
}
