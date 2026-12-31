# RalphX dashboard

[Live website](https://ralphxagents.com/) · [Agent Desk](https://ralphxagents.com/app/) · [Verify JSON](https://ralphxagents.com/#verify) · [Core verifier](https://github.com/ralphxagents/ralphx) · [Gateway](https://github.com/ralphxagents/gateway)

**$RALPHX · X Layer · Chain ID 196**

```text
0x9d611d1ef54482c51c541995ae5a3cf4987dee22
```

RalphX gives you a live view of X Layer activity and tools for monitoring public addresses. This repository contains two builds. Choose the one that matches what you want to test.

| Build | Working directory | Output | Purpose |
| --- | --- | --- | --- |
| Public web app | [web](./web) | `web/dist/` | Network data, Agent Desk and in-browser record verification |
| Standalone dashboard | Repository root | `RalphX.html` | Local permission experiments and integration with a localhost gateway |

## Explore the public app

### Inspect a block

Each dot in Transaction Map represents one transaction in a sampled block. Select a dot to inspect its hash. Resume the feed to return to the latest data.

In Network Pulse, switch between transaction counts and gas utilization. Select the same block in each view. A block with fewer transactions can still use more gas because individual transactions vary in complexity.

Samples are collected while the feed runs. Pauses, background tabs and network errors can leave gaps. The charts are best used for inspecting individual samples.

### Give Block Reader temporary access

1. Register an agent and choose an access duration.
2. Grant access and observe the latest block. With an active grant, the reader checks for updates every three seconds.
3. Request an AI analysis if available. Compare the block height in the response with the current height.
4. Revoke access and export the signed history before refreshing the page.
5. Select the JSON in [Record Verifier](https://ralphxagents.com/#verify). Verification runs on your device.

The public network feed is independent of the grant. Revoking Block Reader stops that reader in the current tab. Other visitors can still read the same public blockchain.

### Follow a wallet

Open [Agent Desk](https://ralphxagents.com/app/), enter a public address and choose a duration and OKB threshold. Use **Alerts only** to narrow the transfer history. AI summaries are requested separately.

The worker follows successful outgoing native transfers with a destination. Internal transfers, token transfers and contract creation fall outside this view. Check the last processed block before drawing conclusions from an empty history.

## Where data lives

| Data | Location | Lifetime |
| --- | --- | --- |
| Block Reader signing key | Browser memory | Current tab session |
| Exported permission record | File you download | Until you remove it |
| Wallet Watch workspace token | Browser local storage | Until site data is cleared |
| Monitor observations | Gateway storage | Subject to the worker’s retention policy |

Treat the workspace token as private. Anyone who has it can access the workspace. Clearing browser data can disconnect you from existing monitors.

## Develop the website

Use Node.js 24 and npm. From the repository root, run the following commands.

```sh
cd web
npm ci
npm run dev
```

Open the URL printed by Vite. Start at `/` for the site or `/app/` for Agent Desk. Public RPC requests need network access. Hosted features also depend on the gateway’s permitted origins and usage limits.

### Check the production build

From the same `web` directory, run the type checker and build.

```sh
npm run typecheck
npm run build
npm run preview
```

The build prepares the site and an Agent Desk entry point. Published files live in [docs](./docs). Make changes in the source files and regenerate the output. When publishing, preserve the custom domain configuration in `docs/CNAME`.

## Local gateway dashboard

Clone [ralphx](https://github.com/ralphxagents/ralphx) alongside this repository. The standalone build imports its journal directly. Starting from the app repository root, run the following.

```sh
(cd ../ralphx && npm ci)
npm ci
npm run build
```

Open `RalphX.html` directly for offline signing with the bundled snapshot at block 79896384. For live reports, follow the [gateway setup](https://github.com/ralphxagents/gateway) and open its localhost URL. Keep model credentials on the server.

## Source guide

| Component | Responsibility |
| --- | --- |
| [App.tsx](./web/src/App.tsx) | Selects the public site or Agent Desk |
| [MapView.tsx](./web/src/MapView.tsx) | Interactive transaction map |
| [Pulse.tsx](./web/src/Pulse.tsx) | Block samples, charts and transaction hashes |
| [Permissions.tsx](./web/src/Permissions.tsx) | Register, grant, revoke, export and verify |
| [Analysis.tsx](./web/src/Analysis.tsx) | Block analysis requests |
| [Desk.tsx](./web/src/Desk.tsx) | Wallet monitors, alerts and summaries |

The web journal mirrors [RalphX core](https://github.com/ralphxagents/ralphx). When changing the record format, test browser exports with the core CLI and check compatibility with existing files.
