import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packModule } from '@heysimp/module-sdk';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'dist');
// Clean dist/ before staging so renaming moduleId never leaves stale .heymod or connector files behind.
rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

// 1. Validate schema, verify scripted replays, and pack deterministic canonical .heymod
const packed = packModule(readFileSync(join(root, 'module.json')));
const moduleId = String(packed.document.moduleId);
const heymodOut = join(distDir, `${moduleId}.heymod`);
writeFileSync(heymodOut, packed.bytes);
console.log(`Packed ${packed.bytes.length} bytes -> ${heymodOut} (${packed.qualifiedId} v${packed.document.edition})`);

// 2. Bundle self-contained Connector Protocol v1 script when declared
const connectorEntry = join(root, 'src', 'connector.ts');
if (existsSync(connectorEntry) && packed.inputs.includes('connector')) {
  const connectorOut = join(distDir, `${moduleId}-connector.cjs`);
  await build({
    entryPoints: [connectorEntry],
    outfile: connectorOut,
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    logLevel: 'info',
  });
}
