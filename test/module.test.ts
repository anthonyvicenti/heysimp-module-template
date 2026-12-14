import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'

test('module.json packs cleanly into dist/<moduleId>.heymod', () => {
  const doc = JSON.parse(readFileSync('module.json', 'utf8')) as {
    format: string
    version: number
    moduleId: string
    recipe: { reader: { fields: Record<string, unknown>; inputs: string[] } }
  }
  assert.equal(doc.format, 'heysimp.module')
  assert.equal(doc.version, 2)
  const packed = JSON.parse(readFileSync(`dist/${doc.moduleId}.heymod`, 'utf8')) as { moduleId: string }
  assert.equal(packed.moduleId, doc.moduleId)
})

test('bundled connector speaks Connector Protocol v1 over stdio', async (t) => {
  const doc = JSON.parse(readFileSync('module.json', 'utf8')) as {
    moduleId: string
    recipe: { reader: { inputs: string[] } }
  }
  if (!doc.recipe.reader.inputs.includes('connector')) return

  const child = spawn(process.execPath, [resolve(`dist/${doc.moduleId}-connector.cjs`)], {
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
  assert.equal((frame.facts as Record<string, unknown>).phase, 'playing')
})
