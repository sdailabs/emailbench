import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { runCli, VERSION, KNOWN_PROVIDERS } from "../bin/emailbench.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

function makeCapture() {
  const out = [];
  const err = [];
  return {
    out,
    err,
    io: {
      stdout: (line) => out.push(line),
      stderr: (line) => err.push(line),
    },
  };
}

test("--version prints package version", async () => {
  const cap = makeCapture();
  const code = await runCli(["--version"], cap.io);
  assert.equal(code, 0);
  assert.equal(cap.out.join("\n").trim(), VERSION);
});

test("--help prints usage and emailbench.dev funnel URL", async () => {
  const cap = makeCapture();
  const code = await runCli(["--help"], cap.io);
  assert.equal(code, 0);
  const text = cap.out.join("\n");
  assert.match(text, /npx emailbench/);
  assert.match(text, /https:\/\/emailbench\.dev/);
});

test("--snapshot prints frozen 6-provider leaderboard offline", async () => {
  const cap = makeCapture();
  const code = await runCli(["--snapshot"], cap.io);
  assert.equal(code, 0);
  const text = cap.out.join("\n");
  for (const provider of ["SMTP2GO", "Resend", "Brevo", "Mailtrap", "MailerSend", "Postmark"]) {
    assert.ok(text.includes(provider), `missing ${provider}`);
  }
  assert.match(text, /https:\/\/emailbench\.dev/);
});

test("--snapshot --json outputs valid structured JSON", async () => {
  const cap = makeCapture();
  const code = await runCli(["--snapshot", "--json"], cap.io);
  assert.equal(code, 0);
  const parsed = JSON.parse(cap.out.join("\n"));
  assert.equal(parsed.providers.length, 6);
  assert.equal(parsed.total_completed, 73);
});

test("mocked fetch handles leaderboard, single provider, compare, and unknown provider", async () => {
  const mockFetch = async (_url, opts) => {
    const body = JSON.parse(opts.body);
    const { name, arguments: args } = body.params;
    if (name === "get_benchmark_summary" && !args.provider) {
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  last_probe_utc: "2026-12-03T00:00:00Z",
                  providers: [
                    {
                      id: "resend",
                      name: "Resend",
                      inbox_rate_pct: 75.0,
                      wilson_95_ci: { lo: 50.0, hi: 90.0 },
                      samples: 20,
                      inbox_ok: 15,
                      p50_delivery_sec: 1.05,
                      price_50k_usd: 20,
                    },
                  ],
                }),
              },
            ],
          },
        }),
        { status: 200 },
      );
    }
    if (name === "get_benchmark_summary" && args.provider === "resend") {
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  provider: {
                    id: "resend",
                    name: "Resend",
                    inbox_rate_pct: 75.0,
                    wilson_95_ci: { lo: 50.0, hi: 90.0 },
                    samples: 20,
                    inbox_ok: 15,
                    p50_delivery_sec: 1.05,
                    free_tier: "3,000/mo",
                    price_50k_usd: 20,
                    isp_breakdown: {
                      gmail: { pct: 100, p50_sec: 0.7 },
                      outlook: { pct: 100, p50_sec: 4.1 },
                      yahoo: { pct: 0, p50_sec: 1.4 },
                    },
                  },
                }),
              },
            ],
          },
        }),
        { status: 200 },
      );
    }
    if (name === "compare_providers") {
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  provider_a: { id: "resend", name: "Resend", inbox_rate_pct: 75.0, wilson_95_ci: { lo: 50, hi: 90 }, samples: 20, inbox_ok: 15, p50_delivery_sec: 1.05, price_50k_usd: 20, free_tier: "3,000/mo" },
                  provider_b: { id: "postmark", name: "Postmark", inbox_rate_pct: 50.0, wilson_95_ci: { lo: 20, hi: 80 }, samples: 6, inbox_ok: 3, p50_delivery_sec: 1.33, price_50k_usd: 55, free_tier: "100/mo" },
                  verdict: "Resend leads on inbox rate and price.",
                }),
              },
            ],
          },
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: {
          isError: true,
          content: [{ type: "text", text: JSON.stringify({ error: "Unknown provider: bogus" }) }],
        },
      }),
      { status: 200 },
    );
  };

  const cap1 = makeCapture();
  assert.equal(await runCli([], { ...cap1.io, fetchImpl: mockFetch }), 0);
  assert.match(cap1.out.join("\n"), /Live IMAP 993 Leaderboard/);

  const cap2 = makeCapture();
  assert.equal(await runCli(["resend"], { ...cap2.io, fetchImpl: mockFetch }), 0);
  assert.match(cap2.out.join("\n"), /https:\/\/emailbench\.dev\/providers\/resend/);

  const cap3 = makeCapture();
  assert.equal(await runCli(["compare", "resend", "postmark"], { ...cap3.io, fetchImpl: mockFetch }), 0);
  assert.match(cap3.out.join("\n"), /https:\/\/emailbench\.dev\/compare\/resend-vs-postmark/);

  const cap4 = makeCapture();
  assert.equal(await runCli(["bogus"], { ...cap4.io, fetchImpl: mockFetch }), 1);
  assert.match(cap4.err.join("\n"), /Unknown provider: bogus/);
});

test("docs/index.html static audit: canonical URL, 6 providers, CTA funnel, zero PII", () => {
  const html = readFileSync(join(ROOT, "docs/index.html"), "utf8");
  assert.match(html, /<link rel="canonical" href="https:\/\/emailbench\.dev\/blog\/imap-993-email-api-benchmark">/);
  assert.match(html, /https:\/\/emailbench\.dev\//);
  for (const slug of KNOWN_PROVIDERS) {
    assert.ok(html.includes(`https://emailbench.dev/providers/${slug}`), `missing provider link ${slug}`);
  }
  assert.doesNotMatch(html, /\/home\/|@gmail\.com|@yahoo\.com|INFISICAL|PRIVATE_KEY/i);
});
