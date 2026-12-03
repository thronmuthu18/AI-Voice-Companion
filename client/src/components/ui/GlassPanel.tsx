import { ReactNode } from "react";

interface GlassPanelProps {
  children: ReactNode;
  className?: string;
}

export default function GlassPanel({ children, className = "" }: GlassPanelProps) {
  return (
    <div
      className={`
        galaxy-glass
        rounded-3xl
        transition-all
        duration-300
        ${className}
      `}
    >
      {children}
    </div>
  );
}
