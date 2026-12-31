import { cn } from "cn";
import { LayersIcon } from "lucide-react";

/** The DocStack mark and wordmark. Size it with a text size class. */
export default function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 font-display text-base",
        className,
      )}
    >
      <LayersIcon className="size-[1.2em] text-primary" aria-hidden="true" />
      DocStack
    </span>
  );
}
