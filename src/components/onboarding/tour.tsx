import * as React from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Compass, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCurrentUser } from "@/hooks/use-current-user";
import { cn } from "@/lib/utils";
import { PAGE_TOURS, TOUR_STEPS, type TourStep } from "./tour-steps";

const OFFERED_KEY = (uid: string) => `tour-offered-${uid}`;

interface TourCtx {
  /** Bez argumenta: glavni obilazak. Sa pathname-om: mini-vodič te stranice. */
  start: (page?: string) => void;
  hasPageTour: (page: string) => boolean;
}
const Ctx = React.createContext<TourCtx>({ start: () => {}, hasPageTour: () => false });
export const useTour = () => React.useContext(Ctx);

/** Pri odjavi: sljedeća prijava ponovo nudi obilazak (osim ako je isključen). */
export function resetTourOffer() {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith("tour-offered-")) sessionStorage.removeItem(k);
  } catch {}
}

function isVisible(el: Element) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}

export function TourProvider({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();
  const qc = useQueryClient();
  const [active, setActive] = React.useState(false);
  const [offer, setOffer] = React.useState(false);
  const [index, setIndex] = React.useState(0);
  const [page, setPage] = React.useState<string | null>(null);

  const filterSteps = React.useCallback(
    (list: TourStep[]) =>
      list.filter((s) =>
        s.when ? s.when({ isAdmin: user.isAdmin, isPirate: user.isPirate, isCollector: user.isCollector, data: user.data }) : true,
      ),
    [user.isAdmin, user.isPirate, user.isCollector, user.data],
  );
  const steps = React.useMemo(
    () => filterSteps(page ? (PAGE_TOURS[page] ?? []) : TOUR_STEPS),
    [filterSteps, page],
  );
  const hasPageTour = React.useCallback((p: string) => filterSteps(PAGE_TOURS[p] ?? []).length > 0, [filterSteps]);

  const uid = user.data?.user.id;
  const dismissed = !!(user.data?.profile as { tutorial_dismissed?: boolean } | null)?.tutorial_dismissed;

  // Automatska ponuda pri svakoj prijavi dok korisnik ne izabere „Ne prikazuj ponovo“.
  React.useEffect(() => {
    if (!uid || user.loading || !user.data?.profile || dismissed) return;
    try {
      if (sessionStorage.getItem(OFFERED_KEY(uid))) return;
      sessionStorage.setItem(OFFERED_KEY(uid), "1");
    } catch {}
    setOffer(true);
  }, [uid, user.loading, user.data?.profile, dismissed]);

  const start = React.useCallback((p?: string) => {
    setPage(typeof p === "string" ? p : null);
    setOffer(false);
    setIndex(0);
    setActive(true);
  }, []);

  const dontShowAgain = React.useCallback(async () => {
    setOffer(false);
    setActive(false);
    if (!uid) return;
    const { error } = await supabase.from("profiles").update({ tutorial_dismissed: true }).eq("id", uid);
    if (error) {
      toast.error("Postavka nije sačuvana", { description: error.message });
      return;
    }
    qc.invalidateQueries({ queryKey: ["current-user"] });
    toast.success("Obilazak se više neće automatski prikazivati. Možeš ga pokrenuti iz menija.");
  }, [uid, qc]);

  return (
    <Ctx.Provider value={{ start, hasPageTour }}>
      {children}
      <Dialog open={offer} onOpenChange={setOffer}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <Compass className="size-6 text-gold" />
            </div>
            <DialogTitle className="text-center font-display">Želiš kratak obilazak?</DialogTitle>
            <DialogDescription className="text-center">
              Pokazaćemo ti najvažnije funkcije: naloge, misije, uvoz highscore liste i praćenje meta.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
            <Button onClick={() => start()} className="w-full">Pokreni obilazak</Button>
            <Button variant="outline" onClick={() => setOffer(false)} className="w-full">Kasnije</Button>
            <Button variant="ghost" size="sm" onClick={dontShowAgain} className="w-full text-muted-foreground">
              Ne prikazuj ponovo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {active && steps.length > 0 && (
        <TourOverlay
          steps={steps}
          index={Math.min(index, steps.length - 1)}
          setIndex={setIndex}
          onClose={() => setActive(false)}
          onDontShow={dontShowAgain}
          showDontShow={!page}
        />
      )}
    </Ctx.Provider>
  );
}

function TourOverlay({
  steps,
  index,
  setIndex,
  onClose,
  onDontShow,
  showDontShow,
}: {
  steps: TourStep[];
  index: number;
  setIndex: (i: number) => void;
  onClose: () => void;
  onDontShow: () => void;
  showDontShow: boolean;
}) {
  const step = steps[index];
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [rect, setRect] = React.useState<DOMRect | null>(null);
  const [searching, setSearching] = React.useState(true);
  const [vw, setVw] = React.useState(() => (typeof window === "undefined" ? 1280 : window.innerWidth));
  const elRef = React.useRef<Element | null>(null);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const last = index === steps.length - 1;
  const stepRef = React.useRef(step);
  stepRef.current = step;

  // Pređi na stranicu koraka.
  React.useEffect(() => {
    if (step.route && pathname !== step.route) nav({ to: step.route });
  }, [step, pathname, nav]);

  // Pronađi ciljni element (čeka da se stranica učita; bez cilja → centrirana kartica).
  React.useEffect(() => {
    elRef.current = null;
    setRect(null);
    if (!step.targets?.length) { setSearching(false); return; }
    setSearching(true);
    const t0 = Date.now();
    let raf = 0;
    const find = () => {
      if (!step.route || location.pathname === step.route) {
        for (const sel of step.targets!) {
          const el = Array.from(document.querySelectorAll(sel)).find(isVisible);
          if (el) {
            elRef.current = el;
            el.scrollIntoView({ block: "center", behavior: "smooth" });
            setRect(el.getBoundingClientRect());
            setSearching(false);
            return;
          }
        }
      }
      if (Date.now() - t0 > 3000) { setSearching(false); return; }
      raf = requestAnimationFrame(find);
    };
    find();
    return () => cancelAnimationFrame(raf);
  }, [step]);

  // Prati poziciju (scroll, resize, promjena layouta).
  React.useEffect(() => {
    const update = () => {
      setVw(window.innerWidth);
      let el = elRef.current;
      if (el && (!el.isConnected || !isVisible(el))) {
        el = null;
        for (const sel of stepRef.current.targets ?? []) {
          const found = Array.from(document.querySelectorAll(sel)).find(isVisible);
          if (found) { el = found; break; }
        }
        elRef.current = el;
      }
      if (el) setRect(el.getBoundingClientRect());
    };
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const iv = setInterval(update, 400);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      clearInterval(iv);
    };
  }, []);

  // Tastatura: ← → Esc
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") last ? onClose() : setIndex(index + 1);
      else if (e.key === "ArrowLeft" && index > 0) setIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, last, onClose, setIndex]);

  React.useEffect(() => { cardRef.current?.focus(); }, [index]);

  if (typeof document === "undefined") return null;

  const pad = 8;
  const mobile = vw < 640;
  const vh = window.innerHeight;
  const hole = rect
    ? {
        left: Math.max(4, rect.left - pad),
        top: Math.max(4, rect.top - pad),
        width: Math.min(rect.width + pad * 2, vw - 8),
        height: Math.min(rect.height + pad * 2, vh - 8),
      }
    : null;

  const cardW = Math.min(360, vw - 24);
  let cardStyle: React.CSSProperties;
  if (!hole || mobile) {
    cardStyle = mobile
      ? { left: 12, right: 12, bottom: 12 }
      : { left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: cardW };
  } else {
    const below = vh - (hole.top + hole.height);
    const left = Math.min(Math.max(12, hole.left), vw - cardW - 12);
    if (below > 220) cardStyle = { left, top: hole.top + hole.height + 12, width: cardW };
    else if (hole.top > 220) cardStyle = { left, bottom: vh - hole.top + 12, width: cardW };
    else if (vw - (hole.left + hole.width) > cardW + 24)
      cardStyle = { left: hole.left + hole.width + 12, top: Math.max(12, Math.min(hole.top, vh - 260)), width: cardW };
    else cardStyle = { left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: cardW };
  }

  const dim = "color-mix(in oklab, var(--background) 72%, transparent)";

  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Obilazak aplikacije">
      {/* Klik van kartice ne radi ništa — korisnik koristi kontrole. */}
      <div className="absolute inset-0" />
      {hole ? (
        <div
          className="pointer-events-none absolute rounded-xl border-2 border-gold/80 transition-all duration-300 ease-out"
          style={{ ...hole, boxShadow: `0 0 0 9999px ${dim}, 0 0 24px 2px color-mix(in oklab, var(--gold) 35%, transparent)` }}
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 transition-colors duration-300" style={{ background: searching ? "transparent" : dim }} />
      )}

      {!searching && (
        <div
          key={step.id}
          ref={cardRef}
          tabIndex={-1}
          style={cardStyle}
          className="pirate-card absolute rounded-2xl border border-gold/40 p-5 shadow-2xl shadow-black/50 outline-hidden animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-300"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Preskoči obilazak"
            className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-4" />
          </button>
          <div className="mb-1 text-[10px] uppercase tracking-widest text-gold/80">
            {`Korak ${index + 1} od ${steps.length}`}
          </div>
          <h3 className="pr-6 font-display text-lg leading-tight">{step.title}</h3>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{step.body}</p>

          <div className="mt-4 flex gap-1" aria-hidden>
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors duration-300",
                  i <= index ? "bg-gold" : "bg-muted",
                )}
              />
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <Button variant="ghost" size="sm" className="px-2 text-muted-foreground" onClick={onClose}>
              Preskoči
            </Button>
            <div className="flex gap-2">
              {index > 0 && (
                <Button variant="outline" size="sm" onClick={() => setIndex(index - 1)}>
                  Nazad
                </Button>
              )}
              <Button size="sm" onClick={() => (last ? onClose() : setIndex(index + 1))}>
                {last ? "Završi" : "Dalje"}
              </Button>
            </div>
          </div>
          {showDontShow && <button
            type="button"
            onClick={onDontShow}
            className="mt-3 text-[11px] text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
          >
            Ne prikazuj ponovo
          </button>}
        </div>
      )}
    </div>,
    document.body,
  );
}
