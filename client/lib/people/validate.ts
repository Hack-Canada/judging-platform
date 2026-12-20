// Input checks for organizers adding sponsors and volunteers by hand.
// Pure so the API routes and tests share one source of truth.

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

export type NewSponsorInput = {
  companyName: string;
  contactName: string;
  contactEmail: string;
  track: string | null;
};

export type NewVolunteerInput = {
  name: string;
  email: string;
};

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LENGTH = 200;

function text(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

function checkRequired(fields: [label: string, value: string][]): string | null {
  for (const [label, value] of fields) {
    if (!value) return `${label} is required.`;
    if (value.length > MAX_LENGTH) return `${label} must be ${MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

/** Trimmed, lowercased email, or null when it doesn't look like one. */
export function normalizeEmail(raw: unknown): string | null {
  const email = text(raw).toLowerCase();
  return EMAIL_SHAPE.test(email) ? email : null;
}

export function validateNewSponsor(body: Record<string, unknown>): ValidationResult<NewSponsorInput> {
  const companyName = text(body.companyName);
  const contactName = text(body.contactName);
  const rawEmail = text(body.contactEmail);
  const missing = checkRequired([
    ["Company name", companyName],
    ["Contact name", contactName],
    ["Contact email", rawEmail],
  ]);
  if (missing) return { ok: false, error: missing };

  const contactEmail = normalizeEmail(rawEmail);
  if (!contactEmail) return { ok: false, error: "Contact email doesn't look like an email address." };

  if (body.track !== undefined && body.track !== null && typeof body.track !== "string") {
    return { ok: false, error: "track must be a string or null." };
  }
  const track = text(body.track) || null;

  return { ok: true, value: { companyName, contactName, contactEmail, track } };
}

export function validateNewVolunteer(body: Record<string, unknown>): ValidationResult<NewVolunteerInput> {
  const name = text(body.name);
  const rawEmail = text(body.email);
  const missing = checkRequired([
    ["Name", name],
    ["Email", rawEmail],
  ]);
  if (missing) return { ok: false, error: missing };

  const email = normalizeEmail(rawEmail);
  if (!email) return { ok: false, error: "Email doesn't look like an email address." };

  return { ok: true, value: { name, email } };
}

/** Postgres unique_violation, e.g. a second insert racing past our pre-check. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}
