# HeySimp Module Template

Build your own **HeySimp** game or activity module in 5 minutes — works out of the box with **Claude Code, Codex, Antigravity, or Cursor** via [`AGENTS.md`](AGENTS.md).

## Quickstart

1. Click **Use this template** on GitHub and name your repo `heysimp-<game-or-activity>`.
2. Clone it locally and run:
   ```bash
   npm install
   npm run build
   npm test
   ```
3. Open your coding agent (Codex, Claude Code, Antigravity, Cursor) and say:
   > *"Turn this template into a HeySimp module for \<Game Name\> (using its log file / local API / window capture)."*
4. **Test live in HeySimp (Dev Mode):**
   - Open **HeySimp → Modules → Load local folder** and choose this repository folder.
   - HeySimp loads both `module.json` and your built `dist/*-connector.cjs` in one click.
5. **Publish for everyone:**
   ```bash
   git tag v1.0.0
   git push --tags
   ```
   GitHub Actions automatically builds and attaches `<moduleId>.heymod` and `<moduleId>-connector.cjs` to the GitHub Release. Anyone can then install your module in HeySimp via **Modules → Install from GitHub** (`yourname/heysimp-<game>`).
