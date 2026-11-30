import * as React from "react";
import { HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Centralni tooltip: hover (kratko kašnjenje), fokus tastaturom i dodir na telefonu
 * (dodir otvara objašnjenje na nekoliko sekundi, bez blokiranja same akcije).
 * `wrap` omotava dijete u span — koristi za onemogućena dugmad i komponente bez ref-a.
 */
export function Hint({
  text,
  children,
  side = "top",
  wrap = false,
  className,
}: {
  text: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  wrap?: boolean;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    setOpen(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 3500);
  };

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild onPointerDown={onPointerDown}>
        {wrap ? (
          <span tabIndex={0} className={cn("inline-flex rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring", className)}>
            {children}
          </span>
        ) : (
          children
        )}
      </TooltipTrigger>
      <TooltipContent
        side={side}
        collisionPadding={10}
        className="max-w-[min(18rem,calc(100vw-2rem))] border border-gold/30 bg-popover text-popover-foreground text-xs leading-snug shadow-lg shadow-black/40 py-2"
      >
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

/** Mala (?) ikona sa objašnjenjem — za labele, filtere i zaglavlja kolona. */
export function InfoHint({ text, side }: { text: React.ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <Hint text={text} side={side}>
      <button
        type="button"
        aria-label="Objašnjenje"
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-full align-middle text-muted-foreground transition-colors hover:text-gold focus-visible:text-gold outline-hidden"
        onClick={(e) => e.preventDefault()}
      >
        <HelpCircle className="size-3.5" />
      </button>
    </Hint>
  );
}
