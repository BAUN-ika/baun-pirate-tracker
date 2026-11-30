import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Anchor, Coins, MapPin, Pencil, Plus, Ship, Timer, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/page-header";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  addAccount,
  deleteAccount,
  updateAccountCoordinates,
  updateAccountPoints,
} from "@/lib/accounts.functions";
import {
  cancelMission,
  completeDueMissions,
  startBulkMissionForMyAccounts,
  startMission,
} from "@/lib/missions.functions";
import {
  MISSION_TYPES,
  missionHours,
  type MissionType,
} from "@/lib/mission-types";
import { CoordsLink, validCoords } from "@/components/coords-link";


export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => ({ meta: [{"title": "Moji nalozi | Pirate Tracker"}, {"name": "description", "content": "Ikariam nalozi, piratski poeni i misije."}, {"property": "og:title", "content": "Moji nalozi | Pirate Tracker"}, {"property": "og:description", "content": "Ikariam nalozi, piratski poeni i misije."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  component: AccountsPage,
});




function AccountsPage() {
  const { data: me } = useCurrentUser();
  const qc = useQueryClient();
  const addFn = useServerFn(addAccount);
  const updPtsFn = useServerFn(updateAccountPoints);
  const updCoordsFn = useServerFn(updateAccountCoordinates);
  const delFn = useServerFn(deleteAccount);
  const startMissionFn = useServerFn(startMission);
  const cancelMissionFn = useServerFn(cancelMission);
  const completeDueFn = useServerFn(completeDueMissions);
  const bulkMissionFn = useServerFn(startBulkMissionForMyAccounts);

  // Best-effort auto-completion of due missions whenever this page is opened.
  useEffect(() => {
    completeDueFn({})
      .then((r) => {
        if (r.completed > 0) {
          qc.invalidateQueries({ queryKey: ["my-accounts"] });
          qc.invalidateQueries({ queryKey: ["all-accounts"] });
          qc.invalidateQueries({ queryKey: ["my-missions"] });
          qc.invalidateQueries({ queryKey: ["all-missions"] });
        }
      })
      .catch(() => undefined);
  }, [completeDueFn, qc]);

  const accounts = useQuery({
    queryKey: ["my-accounts", me?.user.id],
    enabled: !!me?.user.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ikariam_accounts")
        .select("*")
        .eq("owner_user_id", me!.user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const missions = useQuery({
    queryKey: ["my-missions", me?.user.id],
    enabled: !!me?.user.id,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pirate_missions")
        .select("*")
        .eq("user_id", me!.user.id)
        .eq("status", "pending")
        .order("completes_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPts, setNewPts] = useState("0");
  const [newCoords, setNewCoords] = useState("");

  const addMut = useMutation({
    mutationFn: () =>
      addFn({
        data: {
          ikariam_username: newName,
          current_pirate_points: Number(newPts) || 0,
          fortress_coordinates: newCoords.trim(),
        },
      }),
    onSuccess: () => {
      toast.success("Nalog dodan.");
      setAddOpen(false);
      setNewName("");
      setNewPts("0");
      setNewCoords("");
      qc.invalidateQueries({ queryKey: ["my-accounts"] });
      qc.invalidateQueries({ queryKey: ["all-accounts"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (e: any) => toast.error("Greška", { description: e?.message }),
  });

  const startMut = useMutation({
    mutationFn: (vars: { account_id: string; mission_type: MissionType }) =>
      startMissionFn({ data: vars }),
    onSuccess: () => {
      toast.success("Misija pokrenuta.");
      qc.invalidateQueries({ queryKey: ["my-missions"] });
      qc.invalidateQueries({ queryKey: ["all-missions"] });
    },
    onError: (e: any) => toast.error("Greška", { description: e?.message }),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelMissionFn({ data: { mission_id: id } }),
    onSuccess: () => {
      toast.success("Misija otkazana.");
      qc.invalidateQueries({ queryKey: ["my-missions"] });
      qc.invalidateQueries({ queryKey: ["all-missions"] });
    },
    onError: (e: any) => toast.error("Greška", { description: e?.message }),
  });

  const bulkMut = useMutation({
    mutationFn: (type: MissionType) =>
      bulkMissionFn({ data: { mission_type: type } }),
    onSuccess: (res, type) => {
      if (res.created === 0) {
        toast.error("Nemaš nijedan Ikariam nalog za pokretanje misije.");
        return;
      }
      const label = `${missionHours(type)}h`;
      toast.success(`${label} misija je pokrenuta za ${res.created} naloga.`);
      qc.invalidateQueries({ queryKey: ["my-missions"] });
      qc.invalidateQueries({ queryKey: ["all-missions"] });
    },
    onError: () => toast.error("Greška pri pokretanju masovne misije."),
  });

  const missionsByAccount = new Map<string, any[]>();
  for (const m of missions.data ?? []) {
    const arr = missionsByAccount.get(m.ikariam_account_id) ?? [];
    arr.push(m);
    missionsByAccount.set(m.ikariam_account_id, arr);
  }

  const coordsValid = newCoords.trim() === "" ? false : validCoords(newCoords.trim());

  const myTotal = useMemo(() => {
    const rows = accounts.data ?? [];
    return {
      total: rows.reduce((sum, r) => sum + Number(r.current_pirate_points ?? 0), 0),
      withPoints: rows.filter((r) => Number(r.current_pirate_points ?? 0) > 0).length,
      count: rows.length,
    };
  }, [accounts.data]);

  return (
    <div>
      <PageHeader
        title="Moji nalozi"
        description="Tvoji Ikariam nalozi, koordinate tvrđave i piratski poeni."
        actions={
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <Hint text="Dodaj Ikariam nalog sa koordinatama tvrđave i trenutnim piratskim poenima.">
            <DialogTrigger asChild>
              <Button data-tour="add-account">
                <Plus className="size-4 mr-2" />
                Dodaj nalog
              </Button>
            </DialogTrigger>
            </Hint>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Novi Ikariam nalog</DialogTitle>
                <DialogDescription>
                  Unesi tačno korisničko ime kako stoji u igri.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Ikariam username</Label>
                  <Input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={60}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Koordinate tvrđave (npr. 14:28)</Label>
                  <Input
                    value={newCoords}
                    onChange={(e) => setNewCoords(e.target.value)}
                    placeholder="14:28"
                    maxLength={5}
                  />
                  {newCoords.trim() !== "" && !coordsValid && (
                    <p className="text-xs text-destructive">
                      Format mora biti N:N, oba broja između 1 i 99.
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Početni pirate poeni</Label>
                  <Input
                    type="number"
                    min={0}
                    value={newPts}
                    onChange={(e) => setNewPts(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  onClick={() => addMut.mutate()}
                  disabled={!newName.trim() || !coordsValid || addMut.isPending}
                >
                  {addMut.isPending ? "Dodajem..." : "Dodaj"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <MyPointsTotalCard
        total={myTotal.total}
        count={myTotal.count}
        withPoints={myTotal.withPoints}
        loading={accounts.isLoading}
      />

      <BulkMissionsCard
        accountCount={(accounts.data ?? []).length}
        busy={bulkMut.isPending}
        onRun={(type: MissionType) => bulkMut.mutate(type)}
      />

      {accounts.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="pirate-card rounded-2xl p-6 animate-pulse h-40" />
          ))}
        </div>
      ) : (accounts.data ?? []).length === 0 ? (
        <div className="pirate-card rounded-2xl p-12 text-center">
          <Anchor className="size-10 mx-auto text-gold mb-3" />
          <h3 className="font-display text-xl">Još nemaš naloga</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Dodaj svoj prvi Ikariam nalog da počneš pratiti pirate poene.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.data!.map((a) => (
            <AccountCard
              key={a.id}
              account={a}
              missions={missionsByAccount.get(a.id) ?? []}
              onUpdatePts={async (pts) => {
                await updPtsFn({ data: { account_id: a.id, points: pts } });
                toast.success("Poeni ažurirani.");
                qc.invalidateQueries({ queryKey: ["my-accounts"] });
                qc.invalidateQueries({ queryKey: ["all-accounts"] });
                qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
              }}
              onUpdateCoords={async (coords) => {
                await updCoordsFn({
                  data: { account_id: a.id, fortress_coordinates: coords },
                });
                toast.success("Koordinate ažurirane.");
                qc.invalidateQueries({ queryKey: ["my-accounts"] });
                qc.invalidateQueries({ queryKey: ["all-accounts"] });
              }}
              onDelete={async () => {
                await delFn({ data: { account_id: a.id } });
                toast.success("Nalog obrisan.");
                qc.invalidateQueries({ queryKey: ["my-accounts"] });
                qc.invalidateQueries({ queryKey: ["all-accounts"] });
                qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
              }}
              onStartMission={(type) =>
                startMut.mutate({ account_id: a.id, mission_type: type })
              }
              onCancelMission={(id) => cancelMut.mutate(id)}
              startBusy={startMut.isPending}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AccountCard({
  account,
  missions,
  onUpdatePts,
  onUpdateCoords,
  onDelete,
  onStartMission,
  onCancelMission,
  startBusy,
}: {
  account: any;
  missions: any[];
  onUpdatePts: (pts: number) => Promise<void>;
  onUpdateCoords: (coords: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onStartMission: (type: MissionType) => void;
  onCancelMission: (id: string) => void;
  startBusy: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [pts, setPts] = useState(String(account.current_pirate_points));
  const [coords, setCoords] = useState(account.fortress_coordinates ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const n = Number(pts);
    if (!Number.isInteger(n) || n < 0) {
      toast.error("Unesi cijeli pozitivan broj.");
      return;
    }
    if (!validCoords(coords)) {
      toast.error("Koordinate moraju biti N:N (1-99).");
      return;
    }
    setSaving(true);
    try {
      if (n !== account.current_pirate_points) await onUpdatePts(n);
      if (coords !== (account.fortress_coordinates ?? "")) await onUpdateCoords(coords);
      setEditing(false);
    } catch (e: any) {
      toast.error("Greška", { description: e?.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pirate-card rounded-2xl p-6 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-widest text-muted-foreground">
            Ikariam nalog
          </div>
          <div className="font-display text-xl truncate mt-0.5">
            {account.ikariam_username}
          </div>
          {account.fortress_coordinates && (
            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <MapPin className="size-3 text-gold" />
              <CoordsLink coords={account.fortress_coordinates} />
            </div>
          )}
        </div>
        <Anchor className="size-5 text-gold shrink-0" />
      </div>

      <div className="rounded-xl bg-background/40 border border-border p-4">
        <div className="text-xs text-muted-foreground">Pirate poeni</div>
        {editing ? (
          <div className="mt-2 space-y-2">
            <Input
              type="number"
              min={0}
              value={pts}
              onChange={(e) => setPts(e.target.value)}
              className="text-lg"
            />
            <Input
              value={coords}
              onChange={(e) => setCoords(e.target.value)}
              placeholder="Koordinate npr. 14:28"
              maxLength={5}
            />
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving} size="sm">
                {saving ? "..." : "Sačuvaj"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPts(String(account.current_pirate_points));
                  setCoords(account.fortress_coordinates ?? "");
                  setEditing(false);
                }}
              >
                Otkaži
              </Button>
            </div>
          </div>
        ) : (
          <div className="font-display text-3xl text-gold mt-1">
            {Number(account.current_pirate_points).toLocaleString("bs-BA")}
          </div>
        )}
      </div>

      {missions.length > 0 && (
        <div className="space-y-2">
          {missions.map((m) => (
            <MissionProgressInline
              key={m.id}
              mission={m}
              onCancel={() => onCancelMission(m.id)}
            />
          ))}
        </div>
      )}

      <div className="text-xs text-muted-foreground space-y-0.5">
        <div>
          Zadnji update:{" "}
          {new Date(account.last_updated_at).toLocaleString("bs-BA")}
        </div>
        {account.last_collected_at && (
          <div>
            Zadnje skupljanje:{" "}
            {new Date(account.last_collected_at).toLocaleString("bs-BA")}
          </div>
        )}
      </div>

      {!editing && (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Hint text="Izmijeni username, koordinate ili poene. Ručno uneseni poeni imaju prednost nad highscore listom." className="flex-1">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => setEditing(true)}
            >
              <Pencil className="size-3.5 mr-1.5" /> Uredi
            </Button>
            </Hint>
            <AlertDialog>
              <Hint text="Trajno obriši ovaj nalog. Prije brisanja tražiće se potvrda.">
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="text-destructive" aria-label="Obriši nalog">
                  <Trash2 className="size-3.5" />
                </Button>
              </AlertDialogTrigger>
              </Hint>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Obrisati nalog?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Brisanje naloga <b>{account.ikariam_username}</b> je trajno.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Otkaži</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() =>
                      onDelete().catch((e: any) =>
                        toast.error("Greška", { description: e?.message }),
                      )
                    }
                  >
                    Obriši
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
           <div className="grid grid-cols-3 gap-2">
            {MISSION_TYPES.map((m) => (
              <Hint key={m.type} wrap className="w-full" text={`Pokreni ${m.hours}h misiju za ovaj nalog. Kad istekne, automatski dodaje +${m.reward.toLocaleString("bs-BA")} poena.`}>
              <Button
                className="w-full"
                variant="secondary"
                size="sm"
                disabled={startBusy}
                onClick={() => onStartMission(m.type)}
              >
                <Ship className="size-3.5 mr-1.5" /> {m.hours}h misija
              </Button>
              </Hint>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}




function MissionProgressInline({
  mission,
  onCancel,
}: {
  mission: any;
  onCancel: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const start = new Date(mission.started_at).getTime();
  const end = new Date(mission.completes_at).getTime();
  const total = Math.max(1, end - start);
  const elapsed = Math.min(total, Math.max(0, now - start));
  const pct = Math.round((elapsed / total) * 100);
  const remainingMs = Math.max(0, end - now);
  const remH = Math.floor(remainingMs / 3_600_000);
  const remM = Math.floor((remainingMs % 3_600_000) / 60_000);
  const label = `${missionHours(mission.mission_type)}h misija`;

  return (
    <div className="rounded-xl border border-border bg-background/30 p-3">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="flex items-center gap-1.5">
          <Timer className="size-3.5 text-gold" />
          <span className="font-medium">{label}</span>
          <span className="text-muted-foreground">
            · ostalo {remH}h {remM}m
          </span>
        </span>
        <span className="flex items-center gap-2">
          <span className="text-success">+{mission.reward_points}</span>
          <button
            onClick={onCancel}
            className="text-muted-foreground hover:text-destructive"
            aria-label="Otkaži misiju"
          >
            <X className="size-3.5" />
          </button>
        </span>
      </div>
      <Progress value={pct} className="h-1.5" />
    </div>
  );
}

function BulkMissionsCard({
  accountCount,
  busy,
  onRun,
}: {
  accountCount: number;
  busy: boolean;
  onRun: (type: MissionType) => void;
}) {
  const disabled = accountCount === 0 || busy;
  return (
    <div data-tour="mass-missions" className="pirate-card rounded-2xl p-6 mb-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Timer className="size-5 text-gold shrink-0" />
            <h2 className="font-display text-xl">Masovne misije</h2>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Pokreni istu piratsku misiju za sve svoje Ikariam naloge jednim
            klikom.
          </p>
          {accountCount === 0 && (
            <p className="text-xs text-destructive mt-2">
              Dodaj barem jedan Ikariam nalog da bi mogao pokrenuti masovnu misiju.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {MISSION_TYPES.map((m) => (
            <BulkConfirmButton
              key={m.type}
              label={`${m.hours}h misija za sve`}
              disabled={disabled}
              description={`Pokrenuti ${m.hours}h misiju za sve tvoje naloge? Svaki nalog će dobiti +${m.reward} poena kada misija istekne.`}
              onConfirm={() => onRun(m.type)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function BulkConfirmButton({
  label,
  description,
  disabled,
  onConfirm,
}: {
  label: string;
  description: string;
  disabled: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <Hint wrap text={disabled ? "Dodaj barem jedan Ikariam nalog da bi mogao pokrenuti masovnu misiju." : "Pokreni ovu misiju za sve svoje naloge odjednom. Svaki nalog dobija nagradu kad misija istekne."}>
      <AlertDialogTrigger asChild>
        <Button variant="secondary" size="sm" disabled={disabled}>
          <Ship className="size-3.5 mr-1.5" />
          {label}
        </Button>
      </AlertDialogTrigger>
      </Hint>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Masovna misija</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Otkaži</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Pokreni</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function MyPointsTotalCard({
  total,
  count,
  withPoints,
  loading,
}: {
  total: number;
  count: number;
  withPoints: number;
  loading: boolean;
}) {
  return (
    <div className="pirate-card rounded-2xl p-6 mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="size-12 rounded-xl bg-gold/10 border border-gold/30 grid place-items-center shrink-0">
          <Coins className="size-6 text-gold" />
        </div>
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground">
            Ukupno pirate poena — moji nalozi
          </div>
          {loading ? (
            <div className="h-9 w-40 mt-1.5 rounded-md animate-pulse bg-muted" />
          ) : (
            <div className="font-display text-4xl text-gold leading-tight mt-0.5">
              {total.toLocaleString("bs-BA")}
            </div>
          )}
        </div>
      </div>
      {!loading && (
        <div className="flex gap-8 sm:gap-10">
          <div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">
              Nalozi
            </div>
            <div className="font-display text-xl mt-0.5">{count}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">
              S poenima
            </div>
            <div className="font-display text-xl mt-0.5">{withPoints}</div>
          </div>
        </div>
      )}
    </div>
  );
}
