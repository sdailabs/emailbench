#!/usr/bin/env node

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const VERSION = "1.0.0";
export const SITE_URL = "https://emailbench.dev";
export const MCP_URL = "https://emailbench.dev/api/mcp";

export const KNOWN_PROVIDERS = [
  "resend",
  "postmark",
  "smtp2go",
  "mailtrap",
  "brevo",
  "mailersend",
];

// Frozen publication snapshot (2026-12-02 UTC, 73 completed probes) for --snapshot / offline fallback
export const PUBLICATION_SNAPSHOT = Object.freeze({
  brand: "EmailBench",
  domain: "emailbench.dev",
  generated_utc: "2026-12-02T23:54:00Z",
  last_probe_utc: "2026-12-02T23:54:00Z",
  total_completed: 73,
  snapshot_only: true,
  providers: [
    {
      id: "smtp2go",
      name: "SMTP2GO",
      inbox_rate_pct: 72.2,
      wilson_95_ci: { lo: 49.1, hi: 87.5 },
      samples: 18,
      inbox_ok: 13,
      p50_delivery_sec: 8.84,
      api_ms: 1140,
      free_tier: "1,000/mo",
      price_50k_usd: 35,
      isp_breakdown: {
        gmail: { pct: 91.7, p50_sec: 8.84 },
        outlook: { pct: 100.0, p50_sec: 13.24 },
        yahoo: { pct: 0.0, p50_sec: 7.77 },
      },
    },
    {
      id: "resend",
      name: "Resend",
      inbox_rate_pct: 70.6,
      wilson_95_ci: { lo: 46.9, hi: 86.7 },
      samples: 17,
      inbox_ok: 12,
      p50_delivery_sec: 1.07,
      api_ms: 169,
      free_tier: "3,000/mo",
      price_50k_usd: 20,
      isp_breakdown: {
        gmail: { pct: 100.0, p50_sec: 0.75 },
        outlook: { pct: 100.0, p50_sec: 4.25 },
        yahoo: { pct: 0.0, p50_sec: 1.46 },
      },
    },
    {
      id: "brevo",
      name: "Brevo",
      inbox_rate_pct: 66.7,
      wilson_95_ci: { lo: 39.1, hi: 86.2 },
      samples: 12,
      inbox_ok: 8,
      p50_delivery_sec: 1.27,
      api_ms: null,
      free_tier: "9,000/mo",
      price_50k_usd: 29,
      isp_breakdown: {
        gmail: { pct: 100.0, p50_sec: 0.6 },
        outlook: { pct: 100.0, p50_sec: 5.62 },
        yahoo: { pct: 0.0, p50_sec: 2.02 },
      },
    },
    {
      id: "mailtrap",
      name: "Mailtrap",
      inbox_rate_pct: 61.5,
      wilson_95_ci: { lo: 35.5, hi: 82.3 },
      samples: 13,
      inbox_ok: 8,
      p50_delivery_sec: 0.76,
      api_ms: 315,
      free_tier: "4,000/mo",
      price_50k_usd: 30,
      isp_breakdown: {
        gmail: { pct: 85.7, p50_sec: 0.39 },
        outlook: { pct: 100.0, p50_sec: 4.97 },
        yahoo: { pct: 0.0, p50_sec: 0.76 },
      },
    },
    {
      id: "mailersend",
      name: "MailerSend",
      inbox_rate_pct: 50.0,
      wilson_95_ci: { lo: 23.7, hi: 76.3 },
      samples: 10,
      inbox_ok: 5,
      p50_delivery_sec: 4.77,
      api_ms: null,
      free_tier: "500/mo",
      price_50k_usd: 35,
      isp_breakdown: {
        gmail: { pct: 50.0, p50_sec: 2.5 },
        outlook: { pct: 100.0, p50_sec: 7.85 },
        yahoo: { pct: 0.0, p50_sec: null },
      },
    },
    {
      id: "postmark",
      name: "Postmark",
      inbox_rate_pct: 33.3,
      wilson_95_ci: { lo: 6.2, hi: 79.2 },
      samples: 3,
      inbox_ok: 1,
      p50_delivery_sec: 1.33,
      api_ms: null,
      free_tier: "100/mo",
      price_50k_usd: 55,
      isp_breakdown: {
        gmail: { pct: 100.0, p50_sec: 0 },
        outlook: { pct: 0.0, p50_sec: 4.6 },
        yahoo: { pct: 0.0, p50_sec: 1.33 },
      },
    },
  ],
});

export function parseArgs(argv) {
  const flags = {
    json: false,
    snapshot: false,
    help: false,
    version: false,
  };
  const positionals = [];

  for (const arg of argv) {
    if (arg === "--json") flags.json = true;
    else if (arg === "--snapshot") flags.snapshot = true;
    else if (arg === "--help" || arg === "-h") flags.help = true;
    else if (arg === "--version" || arg === "-v") flags.version = true;
    else if (!arg.startsWith("-")) positionals.push(arg.toLowerCase());
    else throw new Error(`Unknown flag: ${arg}`);
  }

  return { flags, positionals };
}

export function formatHelp() {
  return [
    `emailbench v${VERSION} — Live IMAP 993 transactional email deliverability CLI`,
    "",
    "Usage:",
    "  npx emailbench                      Show live leaderboard from emailbench.dev",
    "  npx emailbench <provider>           Show provider details & ISP breakdown",
    "  npx emailbench compare <a> <b>      Compare two providers head-to-head",
    "",
    "Providers:",
    `  ${KNOWN_PROVIDERS.join(", ")}`,
    "",
    "Options:",
    "  --snapshot   Use frozen 2026-12-02 publication summary offline",
    "  --json       Output raw structured JSON",
    "  -v, --version  Print CLI version",
    "  -h, --help     Show this help message",
    "",
    `Live scoreboard, Pareto chart & methodology -> ${SITE_URL}`,
  ].join("\n");
}

function pad(str, width) {
  const s = String(str ?? "");
  return s.length >= width ? s : s + " ".repeat(width - s.length);
}

function fmtPct(val) {
  return typeof val === "number" ? `${val.toFixed(1)}%` : "n/a";
}

function fmtSec(val) {
  return typeof val === "number" ? `${val.toFixed(2)}s` : "n/a";
}

function fmtPrice(val) {
  return typeof val === "number" ? `$${val}/mo` : "n/a";
}

function fmtCi(ci) {
  if (!ci || typeof ci.lo !== "number" || typeof ci.hi !== "number") return "n/a";
  return `${ci.lo.toFixed(1)}%-${ci.hi.toFixed(1)}%`;
}

function fmtIsp(isp) {
  if (!isp || typeof isp !== "object") return "n/a";
  const pctNum = typeof isp.pct === "number"
    ? isp.pct
    : (typeof isp.n === "number" && isp.n > 0 && typeof isp.ok === "number" ? (isp.ok / isp.n) * 100 : null);
  const pct = pctNum !== null ? `${pctNum.toFixed(1)}%` : "n/a";
  const secNum = typeof isp.p50_sec === "number" ? isp.p50_sec : isp.p50;
  const sec = typeof secNum === "number" ? `${secNum.toFixed(2)}s` : "n/a";
  if (typeof isp.ok === "number" && typeof isp.n === "number") {
    return `${pct} (${isp.ok}/${isp.n}, ${sec})`;
  }
  return `${pct} (${sec})`;
}

export function formatLeaderboardTable(data) {
  const providers = Array.isArray(data.providers) ? data.providers : [];
  const header = data.snapshot_only
    ? `EmailBench — Publication Snapshot (${data.generated_utc}, ${data.total_completed ?? 73} probes)`
    : `EmailBench — Live IMAP 993 Leaderboard (updated ${data.last_probe_utc || data.generated_utc || "live"})`;

  const cols = [
    ["Provider", 12],
    ["Inbox", 15],
    ["95% Wilson CI", 15],
    ["P50 Arrival", 12],
    ["50k Price", 10],
  ];
  const sep = cols.map(([, w]) => "-".repeat(w)).join("  ");
  const headLine = cols.map(([label, w]) => pad(label, w)).join("  ");

  const rows = providers.map((p) => {
    const inbox = `${fmtPct(p.inbox_rate_pct)} (${p.inbox_ok ?? 0}/${p.samples ?? 0})`;
    return [
      pad(p.name || p.id, 12),
      pad(inbox, 15),
      pad(fmtCi(p.wilson_95_ci), 15),
      pad(fmtSec(p.p50_delivery_sec), 12),
      pad(fmtPrice(p.price_50k_usd), 10),
    ].join("  ");
  });

  return [
    header,
    sep,
    headLine,
    sep,
    ...rows,
    sep,
    `Live scoreboard, Pareto chart & full breakdown -> ${SITE_URL}`,
  ].join("\n");
}

export function formatProviderDetail(data) {
  const p = data.provider;
  if (!p) return "No provider data returned.";
  const isp = p.isp_breakdown || {};
  return [
    `EmailBench — ${p.name || p.id} (${data.snapshot_only ? "Publication Snapshot" : "Live Telemetry"})`,
    `Overall Inbox : ${fmtPct(p.inbox_rate_pct)} (${p.inbox_ok ?? 0}/${p.samples ?? 0}, 95% CI ${fmtCi(p.wilson_95_ci)})`,
    `P50 Arrival   : ${fmtSec(p.p50_delivery_sec)}`,
    `50k/mo Price  : ${fmtPrice(p.price_50k_usd)} (Free tier: ${p.free_tier || "n/a"})`,
    `Gmail Primary : ${fmtIsp(isp.gmail)}`,
    `Outlook/M365  : ${fmtIsp(isp.outlook)}`,
    `Yahoo Mail    : ${fmtIsp(isp.yahoo)}`,
    "",
    `Full provider telemetry & history -> ${SITE_URL}/providers/${p.id}`,
  ].join("\n");
}

export function formatComparison(data) {
  const a = data.provider_a;
  const b = data.provider_b;
  if (!a || !b) return "Incomplete comparison data.";
  const rows = [
    ["Metric", pad(a.name || a.id, 18), pad(b.name || b.id, 18)],
    ["Inbox Rate", `${fmtPct(a.inbox_rate_pct)} (${a.inbox_ok}/${a.samples})`, `${fmtPct(b.inbox_rate_pct)} (${b.inbox_ok}/${b.samples})`],
    ["95% Wilson CI", fmtCi(a.wilson_95_ci), fmtCi(b.wilson_95_ci)],
    ["P50 Arrival", fmtSec(a.p50_delivery_sec), fmtSec(b.p50_delivery_sec)],
    ["50k/mo Price", fmtPrice(a.price_50k_usd), fmtPrice(b.price_50k_usd)],
    ["Free Tier", a.free_tier || "n/a", b.free_tier || "n/a"],
  ];
  const lines = rows.map(([k, v1, v2]) => `${pad(k, 15)}  ${pad(v1, 18)}  ${pad(v2, 18)}`);
  return [
    `EmailBench — ${a.name || a.id} vs ${b.name || b.id}`,
    "-".repeat(55),
    ...lines,
    "-".repeat(55),
    ...(data.verdict ? [`Summary: ${data.verdict}`] : []),
    `Interactive head-to-head -> ${SITE_URL}/compare/${a.id}-vs-${b.id}`,
  ].join("\n");
}

export async function callMcpTool(name, args = {}, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetchImpl(MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": `emailbench-cli/${VERSION}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${MCP_URL}`);
    }
    const rpc = await res.json();
    if (rpc.error) {
      throw new Error(rpc.error.message || "MCP RPC error");
    }
    const result = rpc.result || {};
    const payload =
      result.structuredContent ||
      JSON.parse(result.content?.[0]?.text || "{}");
    if (result.isError || payload.error) {
      const err = new Error(payload.error || "Unknown tool error");
      err.isToolError = true;
      throw err;
    }
    return payload;
  } finally {
    clearTimeout(timer);
  }
}

function getSnapshotProvider(id) {
  return PUBLICATION_SNAPSHOT.providers.find(
    (p) => p.id === id || p.name.toLowerCase() === id,
  );
}

export async function runCli(argv, io = {}) {
  const stdout = io.stdout || ((line) => process.stdout.write(`${line}\n`));
  const stderr = io.stderr || ((line) => process.stderr.write(`${line}\n`));
  const fetchImpl = io.fetchImpl || fetch;

  const { flags, positionals } = parseArgs(argv);

  if (flags.help) {
    stdout(formatHelp());
    return 0;
  }
  if (flags.version) {
    stdout(VERSION);
    return 0;
  }

  const cmd = positionals[0] || "leaderboard";

  if (flags.snapshot) {
    if (cmd === "leaderboard") {
      stdout(flags.json ? JSON.stringify(PUBLICATION_SNAPSHOT, null, 2) : formatLeaderboardTable(PUBLICATION_SNAPSHOT));
      return 0;
    }
    if (cmd === "compare" && positionals.length === 3) {
      const a = getSnapshotProvider(positionals[1]);
      const b = getSnapshotProvider(positionals[2]);
      if (!a || !b) {
        stderr(`Unknown provider(s) in snapshot. Available: ${KNOWN_PROVIDERS.join(", ")}`);
        return 1;
      }
      const data = { snapshot_only: true, provider_a: a, provider_b: b };
      stdout(flags.json ? JSON.stringify(data, null, 2) : formatComparison(data));
      return 0;
    }
    const p = getSnapshotProvider(cmd);
    if (!p) {
      stderr(`Unknown provider '${cmd}'. Available: ${KNOWN_PROVIDERS.join(", ")}`);
      return 1;
    }
    const data = { snapshot_only: true, provider: p };
    stdout(flags.json ? JSON.stringify(data, null, 2) : formatProviderDetail(data));
    return 0;
  }

  try {
    if (cmd === "leaderboard") {
      const data = await callMcpTool("get_benchmark_summary", {}, fetchImpl);
      stdout(flags.json ? JSON.stringify(data, null, 2) : formatLeaderboardTable(data));
      return 0;
    }

    if (cmd === "compare") {
      if (positionals.length !== 3) {
        stderr("Usage: emailbench compare <provider_a> <provider_b>");
        return 1;
      }
      const data = await callMcpTool(
        "compare_providers",
        { provider_a: positionals[1], provider_b: positionals[2] },
        fetchImpl,
      );
      stdout(flags.json ? JSON.stringify(data, null, 2) : formatComparison(data));
      return 0;
    }

    if (positionals.length === 1) {
      const data = await callMcpTool("get_benchmark_summary", { provider: cmd }, fetchImpl);
      stdout(flags.json ? JSON.stringify(data, null, 2) : formatProviderDetail(data));
      return 0;
    }

    stderr(formatHelp());
    return 1;
  } catch (err) {
    if (err.isToolError) {
      stderr(err.message);
      return 1;
    }
    stderr(`[emailbench] Live API unreachable (${err.message}); showing 2026-12-02 publication snapshot.`);
    if (cmd === "leaderboard") {
      stdout(flags.json ? JSON.stringify(PUBLICATION_SNAPSHOT, null, 2) : formatLeaderboardTable(PUBLICATION_SNAPSHOT));
      return 0;
    }
    const p = getSnapshotProvider(cmd);
    if (p) {
      const data = { snapshot_only: true, provider: p };
      stdout(flags.json ? JSON.stringify(data, null, 2) : formatProviderDetail(data));
      return 0;
    }
    stderr(`Visit ${SITE_URL} for live deliverability telemetry.`);
    return 1;
  }
}

const isDirectRun =
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runCli(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((err) => {
      process.stderr.write(`${err.message}\n`);
      process.exit(1);
    });
}
