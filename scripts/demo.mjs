/**
 * Run an immediate end-to-end demonstration:
 * - For connector modules: spawns the bundled connector with `config: { demo: true }`,
 *   validates every frame against module.json, and evaluates rules.
 * - For data-only / visual modules (no connector input): replays the scripted examples
 *   through the exact rule engine and prints each silence/reaction decision.
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { checkLiveFrame, replayModule, validateModule } from '@heysimp/module-sdk';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const validated = validateModule(readFileSync(join(root, 'module.json')));
const doc = validated.document;
const rulesById = new Map((doc.recipe?.rules ?? []).map((r) => [r.id, r]));

if (!validated.inputs.includes('connector')) {
  console.log(`[demo] Data-only / visual module: ${validated.qualifiedId} v${doc.edition} (replaying scripted examples)`);
  const trace = replayModule(validated);
  let failed = false;
  for (const step of trace) {
    const example = doc.examples[step.example];
    const sampleStep = example?.steps[step.step];
    const matchedId = step.matched[0];
    const sampleLine = matchedId ? rulesById.get(matchedId)?.sampleLine : undefined;
    const decision = step.matched.length
      ? `REACT [${step.matched.join(', ')}]: ${sampleLine ?? step.reason}`
      : `QUIET (${step.reason})`;
    console.log(`[demo] ${example?.name ?? 'Example'} #${step.step + 1}: facts=${JSON.stringify(sampleStep?.facts ?? {})} -> ${decision}`);
    if (!step.ok) {
      failed = true;
      console.error(`[demo]   UNEXPECTED: expected [${step.expected.join(', ')}], got [${step.matched.join(', ')}]`);
    }
  }
  if (failed) process.exit(1);
  process.exit(0);
}

const connectorPath = join(root, 'dist', `${doc.moduleId}-connector.cjs`);
if (!existsSync(connectorPath)) {
  console.error(`Missing ${connectorPath}. Run "npm run build" first.`);
  process.exit(1);
}

const child = spawn(process.execPath, [connectorPath], { stdio: ['pipe', 'pipe', 'pipe'] });
const frames = [];
const rl = createInterface({ input: child.stdout });

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => {
    if (frames.length > 0) {
      child.stdin.write(JSON.stringify({ protocol: 1, type: 'stop' }) + '\n');
      child.stdin.end();
      resolve();
    } else {
      reject(new Error('Demo timed out waiting for connector frames.'));
    }
  }, 4000);
  let settleTimer;
  rl.on('line', (line) => {
    const msg = JSON.parse(line);
    if (msg.type === 'ready') {
      console.log(`[demo] ready: ${msg.name} v${msg.version}`);
    } else if (msg.type === 'status') {
      console.log(`[demo] status: ${msg.message}`);
    } else if (msg.type === 'frame') {
      frames.push(msg);
      if (frames.length >= 3) {
        clearTimeout(timer);
        if (settleTimer) clearTimeout(settleTimer);
        child.stdin.write(JSON.stringify({ protocol: 1, type: 'stop' }) + '\n');
        child.stdin.end();
        resolve();
      } else if (!settleTimer) {
        settleTimer = setTimeout(() => {
          clearTimeout(timer);
          child.stdin.write(JSON.stringify({ protocol: 1, type: 'stop' }) + '\n');
          child.stdin.end();
          resolve();
        }, 250);
      }
    }
  });
  const defaultConfig = {};
  for (const setting of doc.recipe?.reader?.settings ?? []) {
    if (setting.default !== undefined) defaultConfig[setting.id] = setting.default;
  }
  child.stdin.write(JSON.stringify({
    protocol: 1,
    type: 'start',
    runId: 'demo-run',
    sourceId: 'demo',
    generation: 1,
    config: { ...defaultConfig, demo: true },
  }) + '\n');
});

await new Promise((resolve) => child.once('exit', () => resolve()));
rl.close();

// Evaluate the captured live frames through the exact same rule engine used in Desktop.
const baseAt = frames[0]?.atMs ?? 0;
const steps = frames.map((f, idx) => ({
  atMs: Math.max(idx * 1000, Math.round((f.atMs ?? baseAt + idx * 1000) - baseAt)),
  facts: f.facts,
  ...(f.rows ? { rows: f.rows } : {}),
  expect: [],
}));
const trace = replayModule({ ...doc, examples: [{ name: 'Live demo', steps }] });

let hadWarnings = false;
frames.forEach((f, idx) => {
  const warnings = checkLiveFrame(doc, f);
  if (warnings.length) hadWarnings = true;
  const step = trace[idx];
  const matchedId = step?.matched?.[0];
  const sampleLine = matchedId ? rulesById.get(matchedId)?.sampleLine : undefined;
  const decision = step?.matched?.length
    ? `REACT [${step.matched.join(', ')}]: ${sampleLine ?? step.reason}`
    : `QUIET (${step?.reason ?? 'no rule matched'})`;
  console.log(`[demo] frame #${idx + 1}: facts=${JSON.stringify(f.facts)} -> ${decision}`);
  for (const w of warnings) console.warn(`[demo]   DROPPED (host discards this entire frame): ${w}`);
});

if (hadWarnings) process.exit(1);
