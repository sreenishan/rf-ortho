"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2, Search, ShieldCheck, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, Pill, ageSex } from "@/components/patterns/misc";
import { REGION_LABEL } from "@/clinical/templates";
import { loadPatients } from "@/features/patients/actions";
import type { PatientListRow } from "@/features/patients/queries";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const maskMobile = (m: string) => `${m.slice(0, 2)}••• ••${m.slice(-3)}`;

type Page = { rows: PatientListRow[]; nextCursor: string | null };

export function PatientsList({ initial }: { initial: Page }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [data, setData] = useState<Page>(initial);
  const [searching, startSearch] = useTransition();
  const [loadingMore, startMore] = useTransition();
  const first = useRef(true);

  // Search runs server-side via a POST action — the query never goes in the URL.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => startSearch(async () => setData(await loadPatients(query))), 180);
    return () => clearTimeout(t);
  }, [query]);

  const more = () =>
    startMore(async () => {
      if (!data.nextCursor) return;
      const next = await loadPatients(query, data.nextCursor);
      setData((d) => ({ rows: [...d.rows, ...next.rows], nextCursor: next.nextCursor }));
    });

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="relative w-full max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} aria-hidden />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, mobile, UHID or ABHA"
          aria-label="Search patients"
          className="h-11 bg-card pl-10"
          autoComplete="off"
        />
        {searching && <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      </div>

      {searching && data.rows.length === 0 ? (
        <ListSkeleton />
      ) : data.rows.length === 0 ? (
        <div className="surface">
          <EmptyState icon={Users} title={query ? "No matching patients" : "No patients yet"}>
            <Button asChild size="sm" className="mt-3"><Link href="/patients/new"><UserPlus /> Register a patient</Link></Button>
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Phones: card list */}
          <ul className="surface divide-y overflow-hidden md:hidden" aria-label="Patients">
            {data.rows.map((p) => (
              <li key={p.id}>
                <Link href={`/patients/${p.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/50 active:bg-muted">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="min-w-0 font-semibold break-words">{p.name}</span>
                      <span className="num shrink-0 text-sm text-muted-foreground">{ageSex(p.age, p.sex)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="num rounded-md bg-ink-subtle px-1.5 py-px text-caption font-semibold text-ink">{p.uhid}</span>
                      <span className="num truncate">{maskMobile(p.mobile)}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-sm text-subtle-foreground">
                        {p.lastVisit ? (
                          <>
                            <span className="num">{dateFmt.format(new Date(p.lastVisit))}</span>
                            {p.lastRegion && ` · ${REGION_LABEL[p.lastRegion]}`}
                          </>
                        ) : (
                          "No visits"
                        )}
                      </span>
                      <StatusPills p={p} />
                    </div>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-subtle-foreground" strokeWidth={1.75} />
                </Link>
              </li>
            ))}
          </ul>

          {/* Tablet+: table */}
          <div className="surface hidden overflow-x-auto md:block">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Patient</th>
                  <th scope="col">Age / sex</th>
                  <th scope="col">UHID</th>
                  <th scope="col">Mobile</th>
                  <th scope="col">Last visit</th>
                  <th scope="col" className="text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((p) => (
                  <tr key={p.id} className="cursor-pointer" onClick={() => router.push(`/patients/${p.id}`)}>
                    <td className="max-w-0 w-[32%]">
                      <Link
                        href={`/patients/${p.id}`}
                        className="block truncate font-semibold text-foreground hover:text-brand hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {p.name}
                      </Link>
                    </td>
                    <td className="num whitespace-nowrap text-muted-foreground">{ageSex(p.age, p.sex)}</td>
                    <td className="whitespace-nowrap">
                      <span className="num rounded-md bg-ink-subtle px-1.5 py-0.5 text-caption font-semibold text-ink">{p.uhid}</span>
                    </td>
                    <td className="num whitespace-nowrap text-muted-foreground">{maskMobile(p.mobile)}</td>
                    <td className="whitespace-nowrap">
                      {p.lastVisit ? (
                        <>
                          <span className="num">{dateFmt.format(new Date(p.lastVisit))}</span>
                          {p.lastRegion && <span className="text-muted-foreground"> · {REGION_LABEL[p.lastRegion]}</span>}
                        </>
                      ) : (
                        <span className="text-subtle-foreground">No visits</span>
                      )}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <StatusPills p={p} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.nextCursor && (
            <Button variant="outline" onClick={more} disabled={loadingMore} className="mx-auto w-full max-w-xs">
              {loadingMore && <Loader2 className="animate-spin" />} Load more
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function StatusPills({ p }: { p: PatientListRow }) {
  return (
    <>
      {p.activeSurgery && <Pill tone="brand" dot>Surgery</Pill>}
      {p.abha && <Pill><ShieldCheck className="size-3" strokeWidth={1.75} aria-hidden /> ABHA</Pill>}
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-2" aria-busy="true" aria-label="Loading patients">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-14 rounded-lg" />
      ))}
    </div>
  );
}
