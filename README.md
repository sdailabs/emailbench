# EmailBench

**Live IMAP 993 transactional email deliverability & latency benchmark** -> **[https://emailbench.dev](https://emailbench.dev)**

EmailBench continuously measures real inbox placement (Gmail Primary, Outlook/M365, Yahoo Mail) and end-to-end P50 arrival latency across 6 transactional email APIs: **Resend**, **Postmark**, **SMTP2GO**, **Mailtrap**, **Brevo**, and **MailerSend**.

> This repository hosts the thin `npx emailbench` CLI client and a static publication summary. Core probe runners and raw/live probe logs are served exclusively on **[emailbench.dev](https://emailbench.dev)**.

## Quickstart (`npx emailbench`)

```bash
# Live leaderboard from emailbench.dev
npx emailbench

# Single provider breakdown (Gmail / Outlook / Yahoo)
npx emailbench resend

# Head-to-head comparison
npx emailbench compare resend postmark

# Offline frozen publication snapshot (2026-12-02 UTC)
npx emailbench --snapshot
```

## Publication Snapshot (2026-12-02 UTC, 73 Completed Probes)

| Provider | Overall Inbox | 95% Wilson CI | P50 Arrival | 50k/mo Price |
| :--- | :--- | :--- | :--- | :--- |
| **SMTP2GO** | **72.2%** (13/18) | 49.1%–87.5% | 8.84s | $35 |
| **Resend** | **70.6%** (12/17) | 46.9%–86.7% | 1.07s | $20 |
| **Brevo** | **66.7%** (8/12) | 39.1%–86.2% | 1.27s | $29 |
| **Mailtrap** | **61.5%** (8/13) | 35.5%–82.3% | 0.76s | $30 |
| **MailerSend** | **50.0%** (5/10) | 23.7%–76.3% | 4.77s | $35 |
| **Postmark** | **33.3%** (1/3) | 6.2%–79.2% | 1.33s | $55 |

View the live scoreboard, interactive Pareto Frontier chart, and methodology at **[https://emailbench.dev](https://emailbench.dev)**.

## Public MCP Endpoint

AI agents can also query live telemetry directly via JSON-RPC:

- Endpoint: `https://emailbench.dev/api/mcp`
- Tools: `get_benchmark_summary`, `compare_providers`
