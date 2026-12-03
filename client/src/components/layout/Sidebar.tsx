import {
  Sparkles,
  Plus,
  MessageSquare,
  Pin,
  Archive,
  Settings,
  User,
  Trash2,
  CreditCard,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useChatStore } from "../../stores/chat.store";
import { useMessageStore } from "../../stores/message.store";
import { useAuthStore } from "../../stores/auth.store";
import SidebarItem from "./SidebarItem";
import type { Chat } from "../../types/api.types";

interface SidebarProps {
  onNavigate?: () => void;
  forceExpanded?: boolean;
}

export default function Sidebar({ onNavigate, forceExpanded = false }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const {
    chats,
    currentChat,
    fetchChats,
    createChat,
    selectChat,
    renameChat,
    pinChat,
    archiveChat,
    deleteChat,
    searchQuery,
  } = useChatStore();

  const [collapsed, setCollapsed] = useState(() => {
    if (forceExpanded) return false;
    return localStorage.getItem("champai_sidebar_collapsed") === "true";
  });

  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const isCollapsed = forceExpanded ? false : collapsed;

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("champai_sidebar_collapsed", String(next));
  };

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isPinnedRoute = location.pathname === "/pinned";
  const isArchivedRoute = location.pathname === "/archived";

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchChats(isArchivedRoute).catch((err) =>
      console.error("Error loading sidebar chats:", err)
    );
  }, [fetchChats, isArchivedRoute, isAuthenticated]);

  const handleNewChat = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      onNavigate?.();
      return;
    }
    try {
      await createChat("New Chat");
      useMessageStore.getState().clearMessages();
      if (location.pathname !== "/chat") {
        navigate("/chat");
      }
      onNavigate?.();
    } catch (err) {
      console.error("Error creating chat:", err);
    }
  };

  const handleSelectChat = (chat: Chat) => {
    selectChat(chat);
    if (location.pathname !== "/chat") {
      navigate("/chat");
    }
    onNavigate?.();
  };

  const startRename = (chat: Chat, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(chat._id);
    setEditingTitle(chat.title);
  };

  const saveRename = async (chatId: string, e?: React.MouseEvent | React.FormEvent) => {
    e?.stopPropagation();
    e?.preventDefault();
    const trimmed = editingTitle.trim();
    if (trimmed) {
      await renameChat(chatId, trimmed).catch((err) =>
        console.error("Error renaming chat:", err)
      );
    }
    setEditingChatId(null);
  };

  const cancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(null);
  };

  const displayChats = (isPinnedRoute ? chats.filter((c) => c.isPinned) : chats).filter(
    (c) => c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pinnedCount = chats.filter((c) => c.isPinned).length;

  return (
    <aside
      aria-label="Workspace navigation"
      className={`
        ${isCollapsed ? "w-20" : "w-72"}
        h-full flex flex-col gap-3 p-3
        galaxy-glass rounded-none lg:rounded-3xl
        transition-[width] duration-300 ease-out
        overflow-hidden select-none
      `}
    >
      {/* Brand + Collapse Toggle */}
      <div className={`flex items-center ${isCollapsed ? "justify-center flex-col gap-2" : "justify-between"} px-1.5 pt-1`}>
        <button
          type="button"
          onClick={() => {
            navigate("/chat");
            onNavigate?.();
          }}
          className="flex items-center gap-2.5 text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60"
          title="Champ.ai Workspace"
        >
          <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25 border border-white/20">
            <Sparkles size={18} className="text-white" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
                Champ.ai
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Cosmic Workspace
              </p>
            </div>
          )}
        </button>

        {!forceExpanded && (
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={isCollapsed ? "Expand navigation" : "Collapse navigation"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60"
          >
            {isCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        )}
      </div>

      {/* New Chat Primary Action */}
      <button
        type="button"
        onClick={handleNewChat}
        aria-label="New Chat"
        title="New Chat"
        className={`
          w-full rounded-2xl
          bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600
          hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500
          active:scale-[0.98]
          transition-all duration-200
          text-white font-semibold text-sm
          ${isCollapsed ? "py-2.5 px-0" : "py-2.5 px-4"}
          flex items-center justify-center gap-2
          shadow-lg shadow-indigo-500/25
          border border-white/20
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
        `}
      >
        <Plus size={18} />
        {!isCollapsed && <span>New Chat</span>}
      </button>

      {/* Primary Workspace Routes */}
      <nav aria-label="Primary navigation" className="space-y-1">
        <SidebarItem to="/chat" icon={MessageSquare} label="Chat History" collapsed={isCollapsed} onClick={onNavigate} />
        <SidebarItem to="/pinned" icon={Pin} label="Pinned" badge={pinnedCount} collapsed={isCollapsed} onClick={onNavigate} />
        <SidebarItem to="/archived" icon={Archive} label="Archived" collapsed={isCollapsed} onClick={onNavigate} />
        <SidebarItem to="/pricing" icon={CreditCard} label="Subscription" collapsed={isCollapsed} onClick={onNavigate} />
      </nav>

      {/* Conversation History List (expanded mode) */}
      {!isCollapsed ? (
        <div className="flex-1 overflow-y-auto pr-1 space-y-2 min-h-0 pt-1 border-t border-slate-200/40 dark:border-white/10">
          <p className="text-[10px] uppercase text-slate-500 dark:text-slate-400 px-2 pt-1 font-bold tracking-widest">
            {isPinnedRoute ? "Pinned Conversations" : isArchivedRoute ? "Archived Conversations" : "Conversations"}
          </p>

          <div className="space-y-1.5 pb-2">
            {displayChats.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 p-4 text-center rounded-2xl border border-slate-200/30 dark:border-white/5 bg-white/15 dark:bg-white/[0.03]">
                {searchQuery ? "No matching conversations" : "No conversations yet"}
              </div>
            ) : (
              displayChats.map((chat) => {
                const isActive = currentChat?._id === chat._id;
                const isEditing = editingChatId === chat._id;

                return (
                  <div
                    key={chat._id}
                    className={`
                      group relative flex items-center w-full rounded-xl border transition-all duration-200
                      ${
                        isActive
                          ? "border-blue-400/50 bg-blue-500/15 dark:bg-indigo-500/20 text-blue-700 dark:text-white shadow-sm"
                          : "border-transparent bg-transparent text-slate-700 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/[0.06] hover:border-white/20 dark:hover:border-white/10"
                      }
                    `}
                  >
                    {isEditing ? (
                      <form
                        onSubmit={(e) => saveRename(chat._id, e)}
                        className="flex items-center gap-1 w-full px-2 py-1.5"
                      >
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 min-w-0 bg-white/60 dark:bg-slate-900/80 text-xs text-slate-900 dark:text-white px-2 py-1 rounded-lg border border-blue-400/50 outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save title"
                          className="p-1 text-emerald-500 hover:text-emerald-400"
                        >
                          <Check size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRename}
                          aria-label="Cancel rename"
                          className="p-1 text-slate-400 hover:text-slate-200"
                        >
                          <X size={13} />
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSelectChat(chat)}
                          className="flex-1 text-left px-3 py-2.5 pr-20 text-xs sm:text-sm truncate font-medium focus-visible:outline-none"
                          title={chat.title}
                        >
                          {chat.title}
                        </button>

                        {/* Hover Actions */}
                        <div
                          className="
                            absolute right-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100
                            flex items-center gap-0.5 transition-opacity duration-150
                            bg-white/90 dark:bg-slate-900/95 backdrop-blur-md
                            px-1 py-0.5 rounded-lg border border-slate-200/70 dark:border-white/10 shadow-md
                          "
                        >
                          <button
                            type="button"
                            onClick={(e) => startRename(chat, e)}
                            className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
                            title="Rename"
                            aria-label="Rename conversation"
                          >
                            <Pencil size={12} />
                          </button>

                          {!chat.isArchived && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                pinChat(chat._id);
                              }}
                              className={`p-1 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 transition ${
                                chat.isPinned
                                  ? "text-blue-500"
                                  : "text-slate-400 hover:text-slate-700 dark:hover:text-white"
                              }`}
                              title={chat.isPinned ? "Unpin" : "Pin"}
                              aria-label={chat.isPinned ? "Unpin conversation" : "Pin conversation"}
                            >
                              <Pin size={12} className={chat.isPinned ? "fill-blue-500" : ""} />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              archiveChat(chat._id);
                            }}
                            className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
                            title={chat.isArchived ? "Unarchive" : "Archive"}
                            aria-label={chat.isArchived ? "Unarchive conversation" : "Archive conversation"}
                          >
                            <Archive size={12} />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm("Delete this conversation permanently?")) {
                                deleteChat(chat._id);
                              }
                            }}
                            className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-red-500 transition"
                            title="Delete Permanently"
                            aria-label="Delete conversation"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1" />
      )}

      {/* Footer Account Navigation */}
      <div className="mt-auto pt-2 border-t border-slate-200/40 dark:border-white/10 space-y-1">
        <SidebarItem to="/settings" icon={Settings} label="Settings" collapsed={isCollapsed} onClick={onNavigate} />
        <SidebarItem to="/profile" icon={User} label="Profile" collapsed={isCollapsed} onClick={onNavigate} />
      </div>
    </aside>
  );
}
