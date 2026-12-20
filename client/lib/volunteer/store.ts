import { getSql } from "@/lib/db";
import type { NewVolunteerInput } from "@/lib/people/validate";

// Server-side reads/writes for the organizer-managed volunteer list.

export type AdminVolunteerRow = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  shiftCount: number;
};

function toRow(r: Record<string, unknown>): AdminVolunteerRow {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    createdAt: new Date(r.created_at as string).toISOString(),
    shiftCount: Number(r.shift_count ?? 0),
  };
}

export async function listVolunteersForAdmin(): Promise<AdminVolunteerRow[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT v.id, v.name, v.email, v.created_at,
           (SELECT count(*)::int FROM volunteer_assignments a WHERE a.volunteer_id = v.id)
             AS shift_count
    FROM volunteers v
    ORDER BY v.name ASC
  `;
  return rows.map(toRow);
}

/** Insert a volunteer; null when that email is already taken. */
export async function createVolunteer(input: NewVolunteerInput): Promise<AdminVolunteerRow | null> {
  const sql = getSql();
  const rows = await sql`
    INSERT INTO volunteers (name, email)
    SELECT ${input.name}, ${input.email}
    WHERE NOT EXISTS (SELECT 1 FROM volunteers WHERE lower(email) = ${input.email})
    RETURNING id, name, email, created_at, 0 AS shift_count
  `;
  return rows[0] ? toRow(rows[0]) : null;
}

/** Remove a volunteer; their shift assignments cascade. */
export async function deleteVolunteer(volunteerId: string): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`DELETE FROM volunteers WHERE id::text = ${volunteerId} RETURNING id`;
  return rows.length > 0;
}
