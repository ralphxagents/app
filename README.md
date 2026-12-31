# RalphX dashboard

[Public website source](./web) · [@RalphXagents](https://x.com/RalphXagents)

## Local gateway dashboard

Register an agent, sign a time-limited grant, revoke access and export the signed history. The signing key lives in the current browser tab. Export before refreshing.

Clone [ralphx](https://github.com/ralphxagents/ralphx) alongside this directory and install its dependencies first. With Node.js 24, run `npm ci && npm run build` here.

Open `RalphX.html` locally for offline signing with the bundled block snapshot (height 79896384). For live reports, start the [gateway](https://github.com/ralphxagents/gateway) and open its localhost URL.
