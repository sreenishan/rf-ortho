import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getQueueFeed } from "@/features/display/queries";
import { QueueDisplay } from "./queue-display";

export const metadata: Metadata = { title: "Token queue" };

export default async function QueuePage() {
  const { ctx } = await requireUser();
  return <QueueDisplay initial={await getQueueFeed(ctx)} />;
}
