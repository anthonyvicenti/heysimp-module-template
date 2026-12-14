# Building a HeySimp Module (Agent Instructions)

Read this file before modifying `module.json`, `src/connector.ts`, or `test/module.test.ts`.
This repository is a standalone **HeySimp v2 Activity Module**.

## Architecture

A HeySimp module has two parts:
1. **`module.json`** (packed into `dist/<moduleId>.heymod`) — declarative schema of the game/activity:
   - `publisherId` & `moduleId`: lowercase `[a-z0-9.-]`, 2–64 chars (e.g., `"publisherId": "yourname"`, `"moduleId": "balatro"`).
   - `edition`: three-part numeric version (`"1.0.0"`).
   - `recipe.reader.fields`: typed facts (`integer`, `number`, `boolean`, `text`, `choice`) with bounds (`min`/`max` or `values`).
   - `recipe.reader.rows`: optional named card/item/player lists (up to 8 rows, 16 items each, 120 chars/item).
   - `recipe.reader.inputs`: subset of `["sample", "image", "window", "connector"]`. Include `"connector"` if you ship `src/connector.ts`.
   - `recipe.reader.target`: `{ name, windows: ["window title substring"], hint }` so HeySimp recognizes the open app.
   - `recipe.context` (<= 2048 chars) & `recipe.feedback` (<= 1024 chars): plain-text coaching instructions (no HTML, `<`, `>`, or URLs).
   - `recipe.rules`: declarative trigger rules (`changed`, `eq`, `gt`, `crossDownTo`) with `frequency` (`oncePerRun` | `perOccurrence`), `ttlMs`, and `sampleLine`.
   - `examples`: 1+ scripted replay tests verifying expected rule triggers (`expect: ["rule-id"]`).
2. **`src/connector.ts`** (optional, bundled to `dist/<moduleId>-connector.cjs`) — read-only local sensor speaking **HeySimp Connector Protocol v1** over stdio JSON-lines:
   - **NEVER** inject into game memory or automate game inputs. Read official log files, local read-only game APIs (e.g., League Live Client Data `127.0.0.1:2999`, Dota 2 GSI, Hearthstone `Power.log`, Slay the Spire run files), or local state files.
   - **Host -> Connector (`stdin`):**
     - `{"protocol":1,"type":"start","runId":"...","sourceId":"...","generation":1,"config":{}}`
     - `{"protocol":1,"type":"stop"}`
   - **Connector -> Host (`stdout`, one JSON object per line, <= 128 KiB):**
     - On startup: `{"protocol":1,"type":"ready","name":"...","version":"1.0.0"}`
     - On state update: `{"protocol":1,"type":"frame","sequence":1,"atMs":1734130000000,"facts":{...},"rows":{...},"extraContext":"...","notes":["..."]}`
     - On waiting/info: `{"protocol":1,"type":"status","message":"Waiting for match..."}` (or `null` to clear)
     - On stale/truncated log: `{"protocol":1,"type":"stale","message":"..."}`
   - Every fact key emitted in `frame.facts` MUST be declared in `module.json` -> `recipe.reader.fields` (and within bounds).
   - Every row key emitted in `frame.rows` MUST be declared in `module.json` -> `recipe.reader.rows`.
   - `notes` (up to 16 short strings) are shown in HeySimp's `Board & notes` drawer and passed to the character in Focus Mode.
   - Log diagnostics to `stderr`, NEVER `stdout`. Exit cleanly with code `0` on `{"type":"stop"}` or `stdin` EOF.

## Verification Checklist (run before finishing)

```bash
npm run typecheck   # Strict TypeScript check
npm run build       # Packs dist/<moduleId>.heymod + bundles dist/<moduleId>-connector.cjs
npm test            # Validates module.json, replays examples, and tests connector over stdio
```

To test live inside HeySimp: **Modules → Load local folder** and select this repo directory.
To publish: bump `edition` in `module.json` + `version` in `package.json`, commit, and push tag `vX.Y.Z`.
