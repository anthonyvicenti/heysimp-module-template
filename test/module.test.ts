import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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

test('bundled connector speaks Connector Protocol v1 and emits schema-valid frames', async (t) => {
  const validated = validateModule(readFileSync('module.json'))
  if (!validated.inputs.includes('connector')) return
  const moduleId = String(validated.document.moduleId)

  const child = spawn(process.execPath, [resolve(`dist/${moduleId}-connector.cjs`)], {
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  t.after(() => { try { child.kill() } catch {} })

  const messages: Record<string, unknown>[] = []
  const rl = createInterface({ input: child.stdout })
  const gotFrame = new Promise<void>((res, rej) => {
    const timer = setTimeout(() => rej(new Error('Timed out waiting for connector frame')), 5000)
    rl.on('line', (line) => {
      const msg = JSON.parse(line) as Record<string, unknown>
      messages.push(msg)
      if (msg.type === 'frame') {
        clearTimeout(timer)
        res()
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

  await gotFrame
  child.stdin.write(JSON.stringify({ protocol: 1, type: 'stop' }) + '\n')
  await new Promise<void>((res) => child.once('exit', () => res()))

  assert.equal(messages[0]?.type, 'ready')
  const frame = messages.find((m) => m.type === 'frame')
  assert.ok(frame)
  const warnings = checkLiveFrame(validated.document, {
    facts: frame.facts as Record<string, number | boolean | string | null>,
    rows: frame.rows as Record<string, (string | null)[]>,
  })
  assert.deepEqual(warnings, [])
  assert.equal((frame.facts as Record<string, unknown>).phase, 'playing')
})
