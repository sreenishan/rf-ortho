"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2, Search, ShieldCheck, Scissors, UserPlus, Users } from "lucide-react";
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
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, mobile, UHID or ABHA"
          aria-label="Search patients"
          className="pl-9"
          autoComplete="off"
        />
        {searching && <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      </div>

      {searching && data.rows.length === 0 ? (
        <ListSkeleton />
      ) : data.rows.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState icon={Users} title={query ? "No matching patients" : "No patients yet"}>
            <Button asChild size="sm" className="mt-3"><Link href="/patients/new"><UserPlus /> Register a patient</Link></Button>
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Phones: card list */}
          <ul className="grid gap-2 md:hidden">
            {data.rows.map((p) => (
              <li key={p.id}>
                <Link href={`/patients/${p.id}`} className="flex items-center gap-3 rounded-xl border bg-card p-4 active:bg-muted">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold">{p.name}</span>
                      <span className="num shrink-0 text-sm text-muted-foreground">{ageSex(p.age, p.sex)}</span>
                    </div>
                    <div className="num mt-0.5 truncate text-sm text-muted-foreground">
                      {p.uhid} · {maskMobile(p.mobile)}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {p.lastRegion && <Pill>{REGION_LABEL[p.lastRegion]}</Pill>}
                      {p.activeSurgery && <Pill tone="brand"><Scissors className="size-3" /> Surgery</Pill>}
                      {p.abha && <Pill tone="success"><ShieldCheck className="size-3" /> ABHA</Pill>}
                    </div>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-subtle-foreground" />
                </Link>
              </li>
            ))}
          </ul>

          {/* Tablet+: table */}
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <table className="w-full text-left">
              <thead className="border-b bg-muted/40 text-sm text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Patient</th>
                  <th scope="col" className="px-3 py-3 font-medium">UHID</th>
                  <th scope="col" className="hidden px-3 py-3 font-medium lg:table-cell">Mobile</th>
                  <th scope="col" className="px-3 py-3 font-medium">Last visit</th>
                  <th scope="col" className="px-5 py-3 font-medium"><span className="sr-only">Flags</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.rows.map((p) => (
                  <tr
                    key={p.id}
                    className="cursor-pointer hover:bg-muted/40"
                    onClick={() => router.push(`/patients/${p.id}`)}
                  >
                    <td className="px-5 py-3">
                      <Link href={`/patients/${p.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                        {p.name}
                      </Link>
                      <span className="num ml-2 text-sm text-muted-foreground">{ageSex(p.age, p.sex)}</span>
                    </td>
                    <td className="num px-3 py-3 font-mono text-sm">{p.uhid}</td>
                    <td className="num hidden px-3 py-3 text-sm lg:table-cell">{maskMobile(p.mobile)}</td>
                    <td className="px-3 py-3 text-sm">
                      {p.lastVisit ? (
                        <>
                          <span className="num">{dateFmt.format(new Date(p.lastVisit))}</span>
                          {p.lastRegion && <span className="text-muted-foreground"> · {REGION_LABEL[p.lastRegion]}</span>}
                        </>
                      ) : (
                        <span className="text-subtle-foreground">No visits</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        {p.activeSurgery && <Pill tone="brand"><Scissors className="size-3" /> Surgery</Pill>}
                        {p.abha && <Pill tone="success"><ShieldCheck className="size-3" /> ABHA</Pill>}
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

function ListSkeleton() {
  return (
    <div className="grid gap-2" aria-busy="true" aria-label="Loading patients">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-16 rounded-xl" />
      ))}
    </div>
  );
}
