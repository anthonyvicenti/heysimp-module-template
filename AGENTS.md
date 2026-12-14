# Building a HeySimp Module (Agent Instructions)

Read this file before modifying `module.json`, `src/connector.ts`, or `test/module.test.ts`.
This repository is a standalone **HeySimp v2 Activity Module** powered by `@heysimp/module-sdk`.

## Architecture

A HeySimp module has two parts:
1. **`module.json`** (validated and packed into `dist/<moduleId>.heymod`) — declarative schema of the game/activity:
   - `publisherId`: lowercase letters, digits, dots, or hyphens (`^[a-z0-9]+([.-][a-z0-9]+)*$`, e.g. `"yourname"` or `"acme.studio"`).
   - `moduleId`: lowercase letters, digits, and hyphens ONLY — **no dots** (`^[a-z0-9]+(-[a-z0-9]+)*$`, e.g. `"balatro"`).
   - `edition`: three-part numeric version (`"1.0.0"`).
   - `recipe.reader.kind` & `recipe.reader.inputs` (host-enforced):
     - Use `"kind": "facts"` with `"inputs": ["sample", "connector"]` for connector-based modules (no screen OCR).
     - Use `"kind": "visual"` with `"inputs": ["sample", "image", "window"]` for visual-only modules, or `["sample", "image", "window", "connector"]` for hybrid visual + connector modules.
     - Always include `"sample"` so offline scripted replays work.
   - `recipe.reader.fields`: 1–32 typed facts (`integer`, `number`, `boolean`, `text`, `choice`) with bounds (`min`/`max` or `values`).
   - `recipe.reader.rows`: optional 0–8 named card/item/player lists (up to 16 items each, 120 chars/item).
   - `recipe.reader.target`: `{ name, windows: ["window title substring"], hint }` so HeySimp recognizes the open app.
   - `recipe.context` (<= 2048 chars) & `recipe.feedback` (<= 1024 chars): plain-text coaching instructions.
     - **Plain-text safety rule (host-enforced):** NO `<`, `>`, `\`, control chars, or URLs (`http://`, `https://`, `file:`, `data:`) in ANY string inside `module.json`. Write `under 15` instead of `< 15`.
   - `recipe.rules`: 1–32 declarative trigger rules (`changed`, `eq`, `gt`, `crossDownTo`) with `frequency` (`oncePerRun` | `perOccurrence`), `ttlMs` (`1000..30000`), optional `cooldownMs` (only on `perOccurrence`), and `sampleLine`.
   - `examples`: 1+ scripted replay tests with strictly increasing `atMs` verifying expected rule triggers (`expect: ["rule-id"]`). Note: step 0 never fires rules; level-triggered rules fire on rising edge only.
2. **`src/connector.ts`** (optional, bundled to `dist/<moduleId>-connector.cjs`) — local sensor speaking **HeySimp Connector Protocol v1** via `runConnector()` from `@heysimp/module-sdk`:
   - **NEVER** inject into game memory or automate game inputs. Read official log files, local read-only game APIs (e.g., League Live Client Data `127.0.0.1:2999`, Dota 2 GSI, Hearthstone `Power.log`, Slay the Spire run files), or local state files.
   - Use `runConnector({ name, version, start(ctx) { ... return () => cleanup() } })` from `@heysimp/module-sdk` instead of hand-rolling stdio JSONL.
   - Call `ctx.frame({ facts, rows, extraContext, notes })` whenever state changes, `ctx.status(msg)` for connection state, and `ctx.stale(msg)` if a log is truncated/stale.
   - Every fact key emitted in `facts` MUST be declared in `module.json` -> `recipe.reader.fields` (and within bounds).
   - Every row key emitted in `rows` MUST be declared in `module.json` -> `recipe.reader.rows`.
   - `notes` (up to 16 short strings) are shown in HeySimp's `Reference notes` drawer and passed to the character in Focus Mode.
   - Log diagnostics to `stderr`, NEVER `stdout`. Host scrubs secret environment variables before launching your connector and stamps frame timestamps onto its monotonic clock.

## Verification Checklist (run before finishing)

```bash
npm run typecheck   # Strict TypeScript check
npm run build       # Host-parity schema check + replay verification + pack .heymod + bundle connector
npm test            # Validates module.json, replays examples, and tests connector frames against schema
npm run dev         # (Optional) Live-inspect connector output in your terminal
```

To test live inside HeySimp: **Modules → Load local folder** and select this repo directory (after editing & rebuilding your connector, click **Reload connector** on the card for instant iteration).
To publish: bump `edition` in `module.json` + `version` in `package.json`, commit, and push tag `vX.Y.Z`.
