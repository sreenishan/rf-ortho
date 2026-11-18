import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getDrugSets } from "@/features/settings/queries";
import { FavouritesManager } from "./favourites-manager";

export const metadata: Metadata = { title: "My favourites" };

export default async function FavouritesPage() {
  const { ctx } = await requireUser(["DOCTOR"]);
  const { sets, prefs } = await getDrugSets(ctx);
  return <FavouritesManager sets={sets} prefs={{ defaultRegion: prefs.defaultRegion ?? null, pinnedDx: prefs.pinnedDx ?? [] }} />;
}
