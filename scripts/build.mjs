import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) out[key] = canonicalize(value[key]);
    }
    return out;
  }
  return value;
}

mkdirSync(join(root, 'dist'), { recursive: true });

const doc = JSON.parse(readFileSync(join(root, 'module.json'), 'utf8'));
const heymodBytes = Buffer.from(JSON.stringify(canonicalize(doc)), 'utf8');
const heymodOut = join(root, 'dist', `${doc.moduleId}.heymod`);
writeFileSync(heymodOut, heymodBytes);
console.log(`Packed ${heymodBytes.length} bytes -> ${heymodOut}`);

const connectorEntry = join(root, 'src', 'connector.ts');
if (existsSync(connectorEntry) && doc.recipe?.reader?.inputs?.includes('connector')) {
  const connectorOut = join(root, 'dist', `${doc.moduleId}-connector.cjs`);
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
