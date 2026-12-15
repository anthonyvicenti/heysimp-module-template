# HeySimp Module Template

Build your own **HeySimp** game or activity module in 5 minutes — powered by [`@heysimp/module-sdk`](https://github.com/anthonyvicenti/heysimp-module-sdk) and works out of the box with **Claude Code, Codex, Antigravity, or Cursor** via [`AGENTS.md`](AGENTS.md).

## Quickstart

1. Click **Use this template** on GitHub and name your repo `heysimp-<game-or-activity>`.
2. Clone it locally and run:
   ```bash
   npm install
   npm run build
   npm run demo
   npm test
   ```
   `npm run build` cleans `dist/`, validates `module.json`, verifies replays, packs `dist/<moduleId>.heymod`, and bundles `dist/<moduleId>-connector.cjs`. `npm run demo` immediately runs a 3-step live connector demo showing initial silence, a matched reaction, and a quiet repeat.
3. Open your coding agent (Codex, Claude Code, Antigravity, Cursor) and say:
   > *"Turn this template into a HeySimp module for \<Game Name\> (using its log file / local API / window capture)."*
4. **Inspect live connector frames in your terminal:**
   ```bash
   npm run dev
   ```
5. **Test live in HeySimp (Dev Mode):**
   - Open **HeySimp → Modules → Load local folder** and choose this repository folder.
   - HeySimp loads both `module.json` and your built `dist/*-connector.cjs`. After rebuilding your connector, click **Reload connector** on the module card to iterate in 2 seconds.
6. **Publish for everyone:**
   ```bash
   git tag v1.0.0
   git push --tags
   ```
   GitHub Actions automatically validates, replays, builds, and attaches `<moduleId>.heymod` and `<moduleId>-connector.cjs` to the GitHub Release. Anyone can then install your module in HeySimp via **Modules → Install from GitHub** (`yourname/heysimp-<game>`).
