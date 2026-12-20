// Link fields on the hacker submission form accept "github.com/team/repo" as
// well as "https://github.com/team/repo"; a missing scheme is filled in.
// Shared by the wizard (auto-fill + step validation) and submitProject.

const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Prepend https:// when the value has no scheme. Empty stays empty. */
export function withScheme(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (SCHEME.test(value)) return value;
  return `https://${value.replace(/^\/+/, "")}`;
}

/**
 * Normalized http(s) URL, or null when the value isn't a usable link
 * (empty, wrong scheme, spaces, or a host without a dot like "asdf").
 */
export function normalizeUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = withScheme(raw);
  if (!value || /\s/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname;
  if (!host.includes(".") || host.startsWith(".") || host.endsWith(".")) return null;
  return url.toString();
}
