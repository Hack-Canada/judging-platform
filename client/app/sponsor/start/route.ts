import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { parseSponsorId, SPONSOR_COOKIE } from "@/lib/sponsor/identity";
import { getSponsorById } from "@/lib/sponsor/store";

export const dynamic = "force-dynamic";

/**
 * A sponsor's personal link: /sponsor/start?s=<sponsor id>.
 * Remembers who they are (cookie) and sends them to their portal.
 */
export async function GET(request: Request) {
  const id = parseSponsorId(new URL(request.url).searchParams.get("s"));
  const sponsor = id ? await getSponsorById(id).catch(() => null) : null;
  if (!sponsor) redirect("/sponsor?link=invalid");

  (await cookies()).set(SPONSOR_COOKIE, sponsor.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/sponsor");
}
