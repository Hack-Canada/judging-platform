import { deleteVolunteer } from "@/lib/volunteer/store";

/** Organizer removes a volunteer; their shift assignments cascade. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const ok = await deleteVolunteer(id);
    if (!ok) return Response.json({ ok: false, error: "Volunteer not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
