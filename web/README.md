# RalphX web

Run `npm ci` and `npm run dev` in this folder with Node 24. Use `npm run typecheck && npm run build` to produce the static site in dist.

The local demo uses permission-gated reads from https://rpc.xlayer.tech and an in-memory signing key. Refreshing removes the key. The verifier checks the supplied history only.

The journal mirrors [RalphX core](https://github.com/ralphxagents/ralphx). Switchboard Folio is adapted under the included MIT license.
