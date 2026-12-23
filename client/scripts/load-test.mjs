// Concurrent-user load test for the judging platform.
//
// Simulates N virtual users (VUs) behaving like real people during the event,
// against a running server (use a production build: `npm run build && npm start`,
// not `next dev`). No dependencies — plain Node fetch.
//
//   Mix (per VU, chosen at start):
//     70% hacker watching the live judging schedule → GET /api/schedule every 5s
//     15% hacker browsing projects                  → GET /hacker/projects every ~30s
//     10% judge on the desk                         → GET /judging once, then
//                                                      GET /api/judging-config every 10s,
//                                                      POST /api/judgments every ~20s
//      5% sponsor / organizer                       → GET /api/sponsor/picks every 15s,
//                                                      GET /api/admin/sponsors every 15s
//
//   npm run load:test -- --dry-run
//   npm run load:test -- --yes                                  # 1000 VUs, 60s ramp, 180s hold
//   npm run load:test -- --yes --users 300 --ramp 30 --hold 60 --base http://localhost:3200
//   npm run load:test -- --yes --cleanup                        # delete loadtest judgments
//
// Judge writes use judge_id "loadtest-<n>" and stream "loadtest" so they never
// mix with real votes; --cleanup removes them (needs DATABASE_URL).

const DEFAULTS = { base: "http://localhost:3200", users: 1000, ramp: 60, hold: 180 };

function parseArgs(argv) {
  const opts = { ...DEFAULTS, yes: false, dryRun: false, cleanup: false };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split("=", 2);
    const value = () => inline ?? argv[++i];
    const num = () => {
      const n = Number(value());
      if (!Number.isFinite(n) || n < 0) throw new Error(`${flag} needs a non-negative number`);
      return n;
    };
    switch (flag) {
      case "--base": opts.base = value().replace(/\/$/, ""); break;
      case "--users": opts.users = Math.floor(num()); break;
      case "--ramp": opts.ramp = num(); break;
      case "--hold": opts.hold = num(); break;
      case "--yes": opts.yes = true; break;
      case "--dry-run": opts.dryRun = true; break;
      case "--cleanup": opts.cleanup = true; break;
      case "--help":
      case "-h":
        console.log("Usage: npm run load:test -- [--yes] [--users N] [--ramp S] [--hold S] [--base URL] [--dry-run] [--cleanup]");
        process.exit(0);
      default:
        throw new Error(`Unknown flag: ${flag}`);
    }
  }
  return opts;
}

// --- Metrics -----------------------------------------------------------------

const stats = new Map(); // route -> { lat: number[], codes: Map, errors: Map }

function record(route, ms, status, error) {
  let s = stats.get(route);
  if (!s) stats.set(route, (s = { lat: [], codes: new Map(), errors: new Map() }));
  if (error) {
    s.errors.set(error, (s.errors.get(error) ?? 0) + 1);
    return;
  }
  s.lat.push(ms);
  s.codes.set(status, (s.codes.get(status) ?? 0) + 1);
}

function pct(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

const TIMEOUT_MS = 15_000;

async function hit(route, url, init) {
  const start = performance.now();
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    await res.arrayBuffer(); // read the full body, like a browser would
    record(route, performance.now() - start, res.status);
  } catch (err) {
    const name = err?.name === "TimeoutError" ? "timeout" : err?.cause?.code ?? err?.name ?? "error";
    record(route, 0, 0, name);
  }
}

// --- Virtual users -------------------------------------------------------------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = (ms) => ms * (0.8 + Math.random() * 0.4);

function pickPersona(i) {
  const r = (i * 0.6180339887) % 1; // spread personas evenly across the ramp
  if (r < 0.7) return "schedule";
  if (r < 0.85) return "projects";
  if (r < 0.95) return "judge";
  return "sponsor";
}

let sponsorIds = [];

async function runVu(i, base, until) {
  const persona = pickPersona(i);
  if (persona === "schedule") {
    await hit("GET /hacker/schedule (page)", `${base}/hacker/schedule`);
    while (Date.now() < until) {
      await hit("GET /api/schedule", `${base}/api/schedule`);
      await sleep(jitter(5_000));
    }
  } else if (persona === "projects") {
    while (Date.now() < until) {
      await hit("GET /hacker/projects (page)", `${base}/hacker/projects`);
      await sleep(jitter(30_000));
    }
  } else if (persona === "judge") {
    const judgeId = `loadtest-${i}`;
    await hit("GET /judging (page)", `${base}/judging?code=${judgeId}`);
    await hit(
      "GET /api/judgments",
      `${base}/api/judgments?judgeId=${judgeId}&streamId=loadtest&round=1`
    );
    let n = 0;
    let nextVote = Date.now() + jitter(20_000);
    while (Date.now() < until) {
      await hit("GET /api/judging-config", `${base}/api/judging-config`);
      if (Date.now() >= nextVote) {
        n += 1;
        await hit("POST /api/judgments", `${base}/api/judgments`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            items: [
              {
                judgeId,
                streamId: "loadtest",
                projectId: `loadtest-project-${n}`,
                action: "reviewed",
                clientTimestamp: new Date().toISOString(),
              },
            ],
          }),
        });
        nextVote = Date.now() + jitter(20_000);
      }
      await sleep(jitter(10_000));
    }
  } else {
    // Act as a real sponsor: the portal knows who you are from the cookie
    // their personal link sets (lib/sponsor/identity.ts).
    const sponsorId = sponsorIds.length ? sponsorIds[i % sponsorIds.length] : null;
    const asSponsor = sponsorId ? { headers: { cookie: `hc_sponsor=${sponsorId}` } } : undefined;
    while (Date.now() < until) {
      await hit("GET /api/sponsor/picks", `${base}/api/sponsor/picks`, asSponsor);
      await hit("GET /api/admin/sponsors", `${base}/api/admin/sponsors`);
      await sleep(jitter(15_000));
    }
  }
}

// --- Main ----------------------------------------------------------------------

async function cleanup() {
  const { neon } = await import("@neondatabase/serverless");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  const sql = neon(process.env.DATABASE_URL);
  const a = await sql`DELETE FROM judgments WHERE judge_id LIKE 'loadtest-%' RETURNING 1`;
  const b = await sql`DELETE FROM judging_sync_log WHERE judge_id LIKE 'loadtest-%' RETURNING 1`;
  console.log(`Removed ${a.length} loadtest judgments and ${b.length} sync-log rows.`);
}

function report(elapsedS) {
  const rows = [...stats.entries()].sort(([a], [b]) => a.localeCompare(b));
  let total = 0;
  let bad = 0;
  console.log(
    `\n${"route".padEnd(30)} ${"reqs".padStart(7)} ${"rps".padStart(6)} ${"p50".padStart(7)} ${"p95".padStart(7)} ${"p99".padStart(7)} ${"max".padStart(7)}  errors`
  );
  for (const [route, s] of rows) {
    const sorted = [...s.lat].sort((x, y) => x - y);
    const reqs = s.lat.length + [...s.errors.values()].reduce((a, b) => a + b, 0);
    const non2xx = [...s.codes.entries()].filter(([c]) => c >= 400);
    const errs = [
      ...non2xx.map(([c, n]) => `${c}×${n}`),
      ...[...s.errors.entries()].map(([e, n]) => `${e}×${n}`),
    ];
    total += reqs;
    bad += non2xx.reduce((a, [, n]) => a + n, 0) + [...s.errors.values()].reduce((a, b) => a + b, 0);
    const ms = (v) => `${Math.round(v)}ms`.padStart(7);
    console.log(
      `${route.padEnd(30)} ${String(reqs).padStart(7)} ${(reqs / elapsedS).toFixed(1).padStart(6)} ${ms(pct(sorted, 50))} ${ms(pct(sorted, 95))} ${ms(pct(sorted, 99))} ${ms(sorted.at(-1) ?? 0)}  ${errs.join(", ") || "-"}`
    );
  }
  console.log(
    `\nTotal ${total} requests in ${elapsedS.toFixed(0)}s (${(total / elapsedS).toFixed(1)} rps), ${bad} failed (${total ? ((bad / total) * 100).toFixed(2) : 0}%).`
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.cleanup) return cleanup();

  console.log(
    `Plan: ${opts.users} virtual users against ${opts.base}, ramp ${opts.ramp}s, hold ${opts.hold}s.`
  );
  if (opts.dryRun) return;
  if (!opts.yes) {
    console.log("Add --yes to run. This sends real traffic (and loadtest judgments) to that server's database.");
    return;
  }

  // Sponsor personas sign in as real sponsors (see runVu).
  try {
    const res = await fetch(`${opts.base}/api/admin/sponsors`);
    const data = await res.json();
    sponsorIds = (data.sponsors ?? []).map((s) => s.id).filter(Boolean);
  } catch {
    sponsorIds = [];
  }
  console.log(`Sponsor personas: ${sponsorIds.length ? `${sponsorIds.length} sponsors` : "none found (expect 404s)"}`);

  const started = Date.now();
  const until = started + (opts.ramp + opts.hold) * 1000;
  const stepMs = opts.users > 1 ? (opts.ramp * 1000) / (opts.users - 1) : 0;
  const vus = [];
  const progress = setInterval(() => {
    const done = [...stats.values()].reduce(
      (a, s) => a + s.lat.length + [...s.errors.values()].reduce((x, y) => x + y, 0),
      0
    );
    console.log(`  t+${Math.round((Date.now() - started) / 1000)}s  ${done} requests`);
  }, 15_000);

  for (let i = 0; i < opts.users; i++) {
    vus.push(runVu(i, opts.base, until));
    if (stepMs) await sleep(stepMs);
  }
  await Promise.all(vus);
  clearInterval(progress);
  report((Date.now() - started) / 1000);
  console.log("\nRun `npm run load:test -- --cleanup` to remove loadtest judgments.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
