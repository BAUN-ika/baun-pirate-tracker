import { mergeGlobal } from "@/hooks/use-global-entries";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/page-header";
import { InfoHint } from "@/components/hint";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CoordsLink } from "@/components/coords-link";
import { AssignDialog } from "@/components/assign-dialog";
import {
  AllianceBadge,
  StatusBadge,
  useEffectiveRelation,
  type RelationType,
} from "@/components/alliance-badge";
import { TargetActions, TargetStatusCell } from "@/components/target-actions";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  effectivePoints,
  statusOf,
  useBulkTargetActions,
  useTargetActions,
  useTargetStatusMap,
  type TargetRef,
} from "@/hooks/use-target-status";
import { getCurrentPeriod, getPreviousPeriod, type Period } from "@/lib/period";


/** Stabilan kratki ključ (<=64 char) za klaster. */
function hashKey(s: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    h1 ^= s.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 ^ s.charCodeAt(i), 0x85ebca6b) + i) >>> 0;
  }
  return `c${h1.toString(16)}${h2.toString(16)}`;
}

export const Route = createFileRoute("/_authenticated/clusters")({
  head: () => ({ meta: [{"title": "Piratski klasteri | Pirate Tracker"}, {"name": "description", "content": "Geografski klasteri piratskih meta."}, {"property": "og:title", "content": "Piratski klasteri | Pirate Tracker"}, {"property": "og:description", "content": "Geografski klasteri piratskih meta."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  component: ClustersPage,
});

interface Entry {
  rank: number;
  ikariam_username: string;
  pirate_points: number;
  alliance_tag: string | null;
  coordinates: string;
  city_name: string | null;
  x: number;
  y: number;
}

interface Cluster {
  key: string;
  shortKey: string;
  total: number;
  players: Entry[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function parseCoords(c: string | null): { x: number; y: number } | null {
  if (!c) return null;
  const m = c.trim().match(/^(\d{1,2}):(\d{1,2})$/);
  if (!m) return null;
  return { x: +m[1], y: +m[2] };
}

function useClusterData(period: Period) {
  return useQuery({
    queryKey: ["clusters-raw", period.start.toISOString()],
    queryFn: async (): Promise<Entry[]> => {
      // Load allied usernames (Piratski poeni saveza) — to ignore.
      const { data: accs } = await supabase
        .from("ikariam_accounts")
        .select("ikariam_username");
      const allied = new Set(
        (accs ?? []).map((a) => a.ikariam_username.trim().toLowerCase()),
      );

      // Paginated highscore entries for period.
      const PAGE = 1000;
      let from = 0;
      type Raw = {
        rank: number;
        ikariam_username: string;
        pirate_points: number;
        alliance_tag: string | null;
        coordinates: string | null;
        city_name: string | null;
        created_at: string;
      };
      const all: Raw[] = [];
      while (from < 50_000) {
        const { data, error } = await supabase
          .from("highscore_entries")
          .select(
            "rank, ikariam_username, pirate_points, alliance_tag, coordinates, city_name, created_at",
          )
          .gte("period_start", period.start.toISOString())
          .lt("period_start", period.end.toISOString())
          .order("created_at", { ascending: false })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        all.push(...(data as Raw[]));
        if (data.length < PAGE) break;
        from += PAGE;
      }

      // Dedup by username — keep most recent entry (incl. sanitized global data if allowed).
      const merged = (await mergeGlobal(
        all,
        "clusters",
        period.start.toISOString(),
        period.end.toISOString(),
      )) as Raw[];
      const seen = new Set<string>();
      const deduped: Raw[] = [];
      for (const r of merged) {
        const k = r.ikariam_username.trim().toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        deduped.push(r);
      }

      // Filter and map.
      const out: Entry[] = [];
      for (const r of deduped) {
        if (!r.coordinates || !r.pirate_points || !r.ikariam_username) continue;
        const uname = r.ikariam_username.trim();
        if (!uname) continue;
        if (allied.has(uname.toLowerCase())) continue;
        if ((r.alliance_tag ?? "").trim().toLowerCase() === "baun") continue;
        const xy = parseCoords(r.coordinates);
        if (!xy) continue;
        out.push({
          rank: r.rank,
          ikariam_username: uname,
          pirate_points: r.pirate_points,
          alliance_tag: r.alliance_tag,
          coordinates: r.coordinates,
          city_name: r.city_name,
          x: xy.x,
          y: xy.y,
        });
      }
      return out;
    },
  });
}

function buildClusters(entries: Entry[], radius: number): Cluster[] {
  const map = new Map<string, Cluster>();
  for (let i = 0; i < entries.length; i++) {
    const seed = entries[i];
    const members: Entry[] = [];
    for (let j = 0; j < entries.length; j++) {
      const e = entries[j];
      if (
        Math.abs(seed.x - e.x) <= radius &&
        Math.abs(seed.y - e.y) <= radius
      ) {
        members.push(e);
      }
    }
    if (members.length < 2) continue;
    // Build dedup key from sorted username|coords pairs.
    const key = members
      .map((m) => `${m.ikariam_username.toLowerCase()}@${m.coordinates}`)
      .sort()
      .join("|");
    if (map.has(key)) continue;
    const total = members.reduce((s, m) => s + m.pirate_points, 0);
    const xs = members.map((m) => m.x);
    const ys = members.map((m) => m.y);
    map.set(key, {
      key,
      shortKey: hashKey(key),
      total,
      players: members.slice().sort((a, b) => b.pirate_points - a.pirate_points),
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    });
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

type RelationFilter = "all" | "other" | RelationType;
type StatusFilter = "all" | "ready" | "en_route" | "collected";

function ClustersPage() {
  const cur = getCurrentPeriod();
  const prev = getPreviousPeriod();
  const [radiusInput, setRadiusInput] = useState("3");
  const [radius, setRadius] = useState(3);
  const [relationFilter, setRelationFilter] = useState<RelationFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // Debounce.
  useEffect(() => {
    const t = setTimeout(() => {
      const n = Number(radiusInput);
      if (Number.isFinite(n) && n >= 0 && n <= 99) setRadius(Math.floor(n));
    }, 300);
    return () => clearTimeout(t);
  }, [radiusInput]);

  return (
    <div>
      <PageHeader
        title="Piratski klasteri"
        description="Pronađi gdje se nalazi najveća koncentracija piratskih poena u blizini — na osnovu koordinata iz Highscore liste. Igrači iz BAUN saveza i nalozi iz 'Piratski poeni saveza' su isključeni."
      />

      <div data-tour="cluster-filters" className="pirate-card rounded-2xl p-4 mb-4 grid gap-3 sm:grid-cols-3 sm:items-start">
        <div>
          <Label htmlFor="radius" className="text-xs uppercase tracking-widest text-muted-foreground">
            Radius koordinata (±)
          </Label>{" "}<InfoHint text="Koliko polja po x i y igrači smiju biti udaljeni da bi bili u istom klasteru. Klaster ima najmanje 2 igrača." />
          <Input
            id="radius"
            type="number"
            min={0}
            max={99}
            value={radiusInput}
            onChange={(e) => setRadiusInput(e.target.value)}
            className="mt-1"
          />
          <div className="text-[11px] text-muted-foreground mt-1">
            Dva igrača su u istom klasteru ako su i x i y razlika ≤ radius.
          </div>
        </div>

        <div>
          <Label className="text-xs uppercase tracking-widest text-muted-foreground">
            Odnos
          </Label>{" "}<InfoHint text="Filtriraj po konačnom odnosu: odnos igrača ima prednost nad odnosom saveza. Klasteri se ponovo računaju nad filtriranim igračima." />
          <Select
            value={relationFilter}
            onValueChange={(v) => setRelationFilter(v as RelationFilter)}
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Svi</SelectItem>
              <SelectItem value="other">Napadive mete / Other</SelectItem>
              <SelectItem value="our_alliance">Naš savez</SelectItem>
              <SelectItem value="deal">Deal / Dogovor</SelectItem>
              <SelectItem value="protected">Protected / Ne dirati</SelectItem>
            </SelectContent>
          </Select>
          <div className="text-[11px] text-muted-foreground mt-1">
            Koristi konačni odnos (igrač ima prioritet nad savezom).
          </div>
        </div>

        <div>
          <Label className="text-xs uppercase tracking-widest text-muted-foreground">
            Status
          </Label>{" "}<InfoHint text="Filtriraj po zajedničkom statusu mete (Ready, En Route, Pokupljeno). Klasteri se ponovo računaju." />
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as StatusFilter)}
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Svi</SelectItem>
              <SelectItem value="ready">Ready</SelectItem>
              <SelectItem value="en_route">En Route</SelectItem>
              <SelectItem value="collected">Collected</SelectItem>
            </SelectContent>
          </Select>
          <div className="text-[11px] text-muted-foreground mt-1">
            Globalni status mete — isti kao na ostalim stranicama.
          </div>
        </div>
      </div>

      <Tabs defaultValue="current">
        <TabsList className="mb-4">
          <TabsTrigger value="current">Trenutna lista</TabsTrigger>
          <TabsTrigger value="previous">Prethodna lista</TabsTrigger>
        </TabsList>
        <TabsContent value="current">
          <ClusterList
            period={cur}
            radius={radius}
            label="Trenutni period"
            relationFilter={relationFilter}
            statusFilter={statusFilter}
          />
        </TabsContent>
        <TabsContent value="previous">
          <ClusterList
            period={prev}
            radius={radius}
            label="Prethodni period"
            relationFilter={relationFilter}
            statusFilter={statusFilter}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ClusterList({
  period,
  radius,
  label,
  relationFilter,
  statusFilter,
}: {
  period: Period;
  radius: number;
  label: string;
  relationFilter: RelationFilter;
  statusFilter: StatusFilter;
}) {
  const { data, isLoading } = useClusterData(period);
  const { map: statusMap } = useTargetStatusMap();
  const effRelation = useEffectiveRelation();

  // Dataset se filtrira PRIJE računanja klastera.
  const active = useMemo(() => {
    return (data ?? []).filter((e) => {
      const st = statusOf(statusMap, e.ikariam_username)?.status ?? "ready";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      // Pokupljene mete imaju 0 poena svuda — izlaze iz računa klastera,
      // osim kada korisnik eksplicitno traži Collected.
      if (statusFilter !== "collected") {
        if (effectivePoints(statusMap, e.ikariam_username, e.pirate_points) <= 0)
          return false;
      }
      if (relationFilter !== "all") {
        const rel = effRelation(e.ikariam_username, e.alliance_tag).relation;
        if (relationFilter === "other") {
          if (rel !== null) return false;
        } else if (rel !== relationFilter) return false;
      }
      return true;
    });
  }, [data, statusMap, effRelation, relationFilter, statusFilter]);

  const clusters = useMemo(() => buildClusters(active, radius), [active, radius]);

  return (
    <div>
      <div className="text-xs text-muted-foreground mb-3">
        {label}: {period.start.toLocaleString("bs-BA")} →{" "}
        {period.end.toLocaleString("bs-BA")}
        {data ? ` · ${active.length} igrača u analizi` : ""}
      </div>

      {isLoading ? (
        <div className="pirate-card rounded-2xl p-6 text-sm text-muted-foreground">
          Učitavam...
        </div>
      ) : clusters.length === 0 ? (
        <div className="pirate-card rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nema klastera sa najmanje 2 igrača za odabrani radius.
        </div>
      ) : (
        <div data-tour="cluster-list" className="space-y-4">
          {clusters.map((c) => (
            <ClusterCard key={c.key} cluster={c} radius={radius} statusMap={statusMap} />
          ))}
        </div>
      )}
    </div>
  );
}

function ClusterCard({
  cluster,
  radius,
  statusMap,
}: {
  cluster: Cluster;
  radius: number;
  statusMap: ReturnType<typeof useTargetStatusMap>["map"];
}) {
  const effRelation = useEffectiveRelation();
  const { isCollector } = useCurrentUser();
  const actions = useTargetActions("clusters");
  const bulk = useBulkTargetActions("clusters");

  const targets: TargetRef[] = cluster.players.map((p) => ({
    ikariam_username: p.ikariam_username,
    coordinates: p.coordinates,
    alliance_tag: p.alliance_tag,
    rank: p.rank,
    pirate_points: p.pirate_points,
  }));

  const statuses = cluster.players.map(
    (p) => statusOf(statusMap, p.ikariam_username)?.status ?? "ready",
  );
  const anyEnRoute = statuses.some((s) => s === "en_route");
  const clusterStatus = statuses.every((s) => s === "collected")
    ? "collected"
    : anyEnRoute
      ? "en_route"
      : "ready";

  const protectedNames = cluster.players
    .filter((p) => effRelation(p.ikariam_username, p.alliance_tag).relation === "protected")
    .map((p) => p.ikariam_username);
  const warning = protectedNames.length
    ? `U ovom klasteru se nalaze ZABRANJENE mete (${protectedNames.join(", ")}). Da li si siguran da želiš krenuti?`
    : undefined;

  const areaLabel = `${cluster.minX}:${cluster.minY} – ${cluster.maxX}:${cluster.maxY}`;

  return (
    <div className="pirate-card rounded-2xl overflow-hidden">
      <div className="p-4 border-b border-border bg-card/40 flex flex-wrap gap-4 items-center">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
            Total poena
          </div>
          <div className="font-display text-2xl text-gold tabular-nums">
            {cluster.total.toLocaleString("bs-BA")}
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Users className="size-4 text-gold/80" />
          <span className="tabular-nums">{cluster.players.length}</span>
          <span className="text-muted-foreground">igrača</span>
        </div>
        <div className="text-sm">
          <span className="text-muted-foreground">Radius:</span>{" "}
          <span className="text-gold">±{radius}</span>
        </div>
        <div className="text-sm">
          <span className="text-muted-foreground">Područje:</span>{" "}
          <span className="tabular-nums">{areaLabel}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="text-right">
            <StatusBadge status={clusterStatus} />
            <div className="text-[10px] text-muted-foreground mt-0.5">cijeli klaster</div>
          </div>
          <AssignDialog
            targetLabel={`Klaster ${areaLabel} (${cluster.players.length} igrača)`}
            triggerLabel="Kreni (svi)"
            warning={warning}
            loading={bulk.enRouteAll.isPending}
            description={
              <>
                Svi igrači iz klastera ({cluster.players.length}) dobijaju status EN ROUTE
                i taj status je vidljiv svuda u aplikaciji.
              </>
            }
            onConfirm={(name) =>
              bulk.enRouteAll.mutate({ targets, pirate_name: name })
            }
          />
          {isCollector && (
            <AssignDialog
              targetLabel={`Klaster ${areaLabel}`}
              triggerLabel="Pokupi (svi)"
              variant="default"
              title="Ko je pokupio poene klastera?"
              description={
                <>
                  Svim igračima iz klastera ({cluster.players.length}) poeni se resetuju na{" "}
                  <b>0</b> — svuda u aplikaciji — i upisuje se učinak pirata.
                </>
              }
              disabled={clusterStatus === "collected"}
              loading={bulk.collectAll.isPending}
              onConfirm={(name) =>
                bulk.collectAll.mutate({ targets, collected_by_name: name })
              }
            />
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-widest text-muted-foreground bg-card/20">
            <tr>
              <th className="text-right py-2.5 pl-4 pr-2 w-16">Rank</th>
              <th className="text-left py-2.5 px-2">Username</th>
              <th className="text-left py-2.5 px-2">Savez</th>
              <th className="text-right py-2.5 px-2">Poeni</th>
              <th className="text-left py-2.5 px-2">Koordinate</th>
              <th className="text-left py-2.5 px-2">Grad</th>
              <th className="text-left py-2.5 px-2">Status</th>
              <th className="text-right py-2.5 pr-4 pl-2">Akcija</th>
            </tr>
          </thead>
          <tbody>
            {cluster.players.map((p) => {
              const er = effRelation(p.ikariam_username, p.alliance_tag);
              return (
                <tr
                  key={`${p.ikariam_username}-${p.coordinates}`}
                  className="border-t border-border hover:bg-card/60"
                >
                  <td className="py-2 pl-4 pr-2 text-right font-display text-gold">
                    #{p.rank}
                  </td>
                  <td className="py-2 px-2 font-medium truncate max-w-[16rem]">
                    {p.ikariam_username}
                  </td>
                  <td className="py-2 px-2">
                    <AllianceBadge
                      tag={p.alliance_tag}
                      relation={er.relation}
                      fromPlayer={er.fromPlayer}
                    />
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    {effectivePoints(
                      statusMap,
                      p.ikariam_username,
                      p.pirate_points,
                    ).toLocaleString("bs-BA")}
                  </td>
                  <td className="py-2 px-2">
                    <CoordsLink coords={p.coordinates} />
                  </td>
                  <td className="py-2 px-2 text-muted-foreground truncate max-w-[12rem]">
                    {p.city_name ?? "—"}
                  </td>
                  <td className="py-2 px-2">
                    <TargetStatusCell username={p.ikariam_username} map={statusMap} />
                  </td>
                  <td className="py-2 pr-4 pl-2">
                    <TargetActions
                      target={{
                        ikariam_username: p.ikariam_username,
                        coordinates: p.coordinates,
                        alliance_tag: p.alliance_tag,
                        rank: p.rank,
                        pirate_points: p.pirate_points,
                      }}
                      relation={er.relation}
                      map={statusMap}
                      actions={actions}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
