import clsx from "clsx";
import type { ButtonHTMLAttributes, HTMLAttributes } from "react";

export function Glass({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx("glass rounded-2xl", className)} {...p} />;
}

export function Button({ className, variant = "primary", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
        variant === "primary" && "bg-white text-black hover:bg-white/90",
        variant === "ghost" && "border hairline bg-white/[0.03] text-text hover:bg-white/[0.07]",
        variant === "danger" && "bg-bad/90 text-black hover:bg-bad",
        className,
      )}
      {...p}
    />
  );
}

export function Pill({ className, active, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      className={clsx(
        "rounded-full border px-3 py-1 text-xs transition",
        active ? "border-white/30 bg-white/10 text-text" : "hairline text-muted hover:text-text",
        className,
      )}
      {...p}
    />
  );
}
