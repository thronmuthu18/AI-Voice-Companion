import AiPresence from "../ui/AiPresence";

export default function EmptyState() {
  return (
    <div className="flex flex-1 items-center justify-center py-6 px-4 select-none">
      <div className="flex flex-col items-center gap-3">
        <AiPresence state="idle" size={64} />
        <span className="text-xs font-medium tracking-widest uppercase text-slate-500 dark:text-slate-400/80">
          Ready
        </span>
      </div>
    </div>
  );
}
