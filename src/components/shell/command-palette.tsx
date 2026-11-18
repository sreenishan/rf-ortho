"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { UserPlus, UserRound, MoonStar } from "lucide-react";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut,
} from "@/components/ui/command";
import { searchPatients, type PatientHit } from "@/features/patients/search";
import { navFor, DISPLAY_LINK } from "./nav";

const SEX_SHORT: Record<string, string> = { MALE: "M", FEMALE: "F", OTHER: "O" };

export function CommandPalette({ open, onOpenChange, isDoctor }: { open: boolean; onOpenChange: (o: boolean) => void; isDoctor: boolean }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PatientHit[]>([]);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (query.trim().length < 2) return;
    const t = setTimeout(() => startTransition(async () => setHits(await searchPatients(query))), 140);
    return () => clearTimeout(t);
  }, [query]);

  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  const showHits = query.trim().length >= 2;

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Find a patient or jump to an action"
      className="max-md:inset-0 max-md:top-0 max-md:left-0 max-md:h-dvh max-md:max-w-none max-md:translate-x-0 max-md:rounded-none! md:top-[18%] md:max-w-xl"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Search name, mobile, UHID or action…"
        aria-label="Search patients and actions"
      />
      <CommandList className="max-md:max-h-none max-md:flex-1 md:max-h-[60vh]">
        {showHits && (
          <>
            <CommandEmpty>{pending ? "Searching…" : "No patients found. Try mobile number or UHID."}</CommandEmpty>
            {hits.length > 0 && (
              <CommandGroup heading="Patients">
                {hits.map((p) => (
                  <CommandItem key={p.id} value={`${p.name} ${p.uhid} ${p.id}`} onSelect={() => go(`/patients/${p.id}`)}>
                    <UserRound />
                    <span className="truncate font-medium">{p.name}</span>
                    <span className="num text-sm text-muted-foreground">
                      {p.age ?? "—"}{SEX_SHORT[p.sex]} · {p.uhid} · ••{p.mobileLast4}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </>
        )}
        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => go("/patients/new")}>
            <UserPlus /> New patient <CommandShortcut>N</CommandShortcut>
          </CommandItem>
          {navFor(isDoctor).map((n) => (
            <CommandItem key={n.href} onSelect={() => go(n.href)}>
              <n.icon /> {n.label}
              {n.shortcut && <CommandShortcut>{n.shortcut}</CommandShortcut>}
            </CommandItem>
          ))}
          <CommandItem onSelect={() => go(DISPLAY_LINK.href)}>
            <DISPLAY_LINK.icon /> Open clinic display
          </CommandItem>
          <CommandItem
            onSelect={() => {
              setTheme(resolvedTheme === "dark" ? "light" : "dark");
              onOpenChange(false);
            }}
          >
            <MoonStar /> Toggle dark mode
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
