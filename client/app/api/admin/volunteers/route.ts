import { isUniqueViolation, validateNewVolunteer } from "@/lib/people/validate";
import { createVolunteer, listVolunteersForAdmin } from "@/lib/volunteer/store";

export const dynamic = "force-dynamic";

const DUPLICATE = "A volunteer with that email already exists.";

/** Every volunteer with how many shifts they're on. */
export async function GET() {
  try {
    return Response.json({ ok: true, volunteers: await listVolunteersForAdmin() });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

/** Organizer adds a volunteer by hand. Body: { name, email } */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return Response.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
    }
    const parsed = validateNewVolunteer(body);
    if (!parsed.ok) return Response.json({ ok: false, error: parsed.error }, { status: 400 });

    const volunteer = await createVolunteer(parsed.value);
    if (!volunteer) return Response.json({ ok: false, error: DUPLICATE }, { status: 409 });
    return Response.json({ ok: true, volunteer }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ ok: false, error: DUPLICATE }, { status: 409 });
    }
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
