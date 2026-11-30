import { useLocation } from "@tanstack/react-router";
import { CircleHelp } from "lucide-react";
import { useTour } from "@/components/onboarding/tour";
import { Hint } from "@/components/hint";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  const { pathname } = useLocation();
  const tour = useTour();
  const help = tour.hasPageTour(pathname);
  return (
    <div data-tour="page-header" className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
      <div>
        <h1 className="font-display text-3xl text-foreground flex items-center gap-2">
          <span className="min-w-0">{title}</span>
          {help && (
            <Hint text="Kratak vodič za ovu stranicu">
              <button
                type="button"
                onClick={() => tour.start(pathname)}
                aria-label="Vodič za ovu stranicu"
                className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:text-gold"
              >
                <CircleHelp className="size-5" />
              </button>
            </Hint>
          )}
        </h1>
        {description && (
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        )}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}
