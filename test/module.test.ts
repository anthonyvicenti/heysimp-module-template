import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { checkLiveFrame, packModule, replayModule, validateModule } from '@heysimp/module-sdk'

test('module.json passes host-parity validation, scripted replays, and deterministic packing', () => {
  const raw = readFileSync('module.json')
  const validated = validateModule(raw)
  const trace = replayModule(validated)
  assert.ok(trace.length > 0)
  for (const step of trace) {
    assert.equal(step.ok, true, `examples[${step.example}].steps[${step.step}]: ${step.reason}`)
  }

  const packed = packModule(raw)
  const moduleId = String(packed.document.moduleId)
  const onDisk = readFileSync(`dist/${moduleId}.heymod`)
  assert.deepEqual(onDisk, packed.bytes)
})

test('build script cleans stale dist artifacts and stages exact files derived from moduleId and inputs', () => {
  const validated = validateModule(readFileSync('module.json'))
  const moduleId = String(validated.document.moduleId)
  const hasConnector = validated.inputs.includes('connector') && existsSync(resolve('src/connector.ts'))
  const stalePath = resolve('dist/stale-old-connector.cjs')
  writeFileSync(stalePath, '// stale\n', 'utf8')
  assert.equal(existsSync(stalePath), true)
  execFileSync(process.execPath, [resolve('scripts/build.mjs')])
  assert.equal(existsSync(stalePath), false)
  const expected = hasConnector ? [`${moduleId}-connector.cjs`, `${moduleId}.heymod`] : [`${moduleId}.heymod`]
  const files = readdirSync(resolve('dist')).sort()
  assert.deepEqual(files, expected.sort())
})

test('renaming moduleId or switching to a visual-only module builds cleanly with zero stale artifacts', (t) => {
  const scratch = mkdtempSync(join(tmpdir(), 'heysimp-template-rename-'))
  t.after(() => rmSync(scratch, { recursive: true, force: true }))
  cpSync(resolve('scripts'), join(scratch, 'scripts'), { recursive: true })
  cpSync(resolve('package.json'), join(scratch, 'package.json'))
  symlinkSync(resolve('node_modules'), join(scratch, 'node_modules'), 'junction')
  // Synthesize a minimal connector fixture so visual-only projects that delete src/connector.ts still pass.
  mkdirSync(join(scratch, 'src'), { recursive: true })
  writeFileSync(
    join(scratch, 'src', 'connector.ts'),
    "import { runConnector } from '@heysimp/module-sdk'\n"
    + "runConnector({ name: 'Speedrun Fixture', version: '1.0.0', start({ emitFrame }) { emitFrame({ facts: { status: 'running' } }); return () => {} } })\n",
    'utf8',
  )

  // Use an independent fixed fixture so author edits to module.json (such as visual-only or renamed facts) never break build-script checks.
  const connectorFixture = {
    format: 'heysimp.module',
    version: 2,
    publisherId: 'community.creator',
    moduleId: 'speedrun',
    edition: '1.0.0',
    hostVersions: [2],
    capabilities: ['activity'],
    title: 'Speedrun Splits',
    summary: 'Follows live split milestones.',
    recipe: {
      reader: {
        kind: 'facts',
        version: 1,
        inputs: ['sample', 'connector'],
        fields: { status: { type: 'choice', values: ['idle', 'running'] } },
      },
      context: 'Follow splits and stay concise.',
      feedback: 'One short line.',
      proactive: 'rules',
      rules: [{
        id: 'started',
        all: [{ field: 'status', op: 'changed' }, { field: 'status', op: 'eq', value: 'running' }],
        frequency: 'oncePerRun',
        ttlMs: 5000,
        sampleLine: 'Run started!',
      }],
    },
    examples: [{
      name: 'Start',
      steps: [
        { atMs: 0, facts: { status: 'idle' }, expect: [] },
        { atMs: 1000, facts: { status: 'running' }, expect: ['started'] },
      ],
    }],
  }

  // 1. Renamed connector module (speedrun) with proactive: 'rules'
  writeFileSync(join(scratch, 'module.json'), JSON.stringify(connectorFixture, null, 2), 'utf8')
  execFileSync(process.execPath, [join(scratch, 'scripts/build.mjs')], { cwd: scratch })
  assert.deepEqual(readdirSync(join(scratch, 'dist')).sort(), ['speedrun-connector.cjs', 'speedrun.heymod'])

  // 2. Visual-only module (no connector) drops stale connector artifacts completely.
  const visualFixture = structuredClone(connectorFixture)
  visualFixture.moduleId = 'visual-coach'
  visualFixture.recipe.reader.kind = 'visual'
  visualFixture.recipe.reader.inputs = ['sample', 'image', 'window']
  writeFileSync(join(scratch, 'module.json'), JSON.stringify(visualFixture, null, 2), 'utf8')
  execFileSync(process.execPath, [join(scratch, 'scripts/build.mjs')], { cwd: scratch })
  assert.deepEqual(readdirSync(join(scratch, 'dist')).sort(), ['visual-coach.heymod'])
})

test('bundled connector speaks Connector Protocol v1 and emits schema-valid demo frames', async (t) => {
  const validated = validateModule(readFileSync('module.json'))
  if (!validated.inputs.includes('connector')) return
  const moduleId = String(validated.document.moduleId)

  const child = spawn(process.execPath, [resolve(`dist/${moduleId}-connector.cjs`)], {
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  t.after(() => { try { child.kill() } catch {} })

  const messages: Record<string, unknown>[] = []
  const rl = createInterface({ input: child.stdout })
  const gotFrames = new Promise<void>((res, rej) => {
    const timer = setTimeout(() => {
      if (messages.some((m) => m.type === 'frame')) res()
      else rej(new Error('Timed out waiting for connector demo frames'))
    }, 4000)
    let settleTimer: ReturnType<typeof setTimeout> | undefined
    rl.on('line', (line) => {
      const msg = JSON.parse(line) as Record<string, unknown>
      messages.push(msg)
      const count = messages.filter((m) => m.type === 'frame').length
      if (count >= 3) {
        clearTimeout(timer)
        if (settleTimer) clearTimeout(settleTimer)
        res()
      } else if (count >= 1 && !settleTimer) {
        settleTimer = setTimeout(() => {
          clearTimeout(timer)
          res()
        }, 250)
      }
    })
  })

  child.stdin.write(JSON.stringify({
    protocol: 1,
    type: 'start',
    runId: 'test-1',
    sourceId: 'connector',
    generation: 1,
    config: { demo: true },
  }) + '\n')

  await gotFrames
  child.stdin.write(JSON.stringify({ protocol: 1, type: 'stop' }) + '\n')
  await new Promise<void>((res) => child.once('exit', () => res()))

  assert.equal(messages[0]?.type, 'ready')
  const frames = messages.filter((m) => m.type === 'frame')
  assert.ok(frames.length >= 1, 'Expected at least one demo frame')
  for (const frame of frames) {
    const facts = frame.facts as Record<string, number | boolean | string | null>
    assert.ok(Object.keys(facts).length > 0, 'Expected non-empty facts in demo frame')
    const warnings = checkLiveFrame(validated.document, {
      facts,
      rows: frame.rows as Record<string, (string | null)[]>,
    })
    assert.deepEqual(warnings, [])
  }
})
