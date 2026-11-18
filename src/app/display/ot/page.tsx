import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getOtFeed } from "@/features/display/queries";
import { OtDisplay } from "./ot-display";

export const metadata: Metadata = { title: "Surgery board" };

export default async function OtPage() {
  const { ctx } = await requireUser();
  return <OtDisplay initial={await getOtFeed(ctx)} />;
}
