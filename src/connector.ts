/**
 * Starter read-only HeySimp Connector Protocol v1 sensor.
 *
 * Replace the sample polling logic inside `start()` with your game's local log
 * watcher or read-only local API client (never read game memory or send inputs).
 */
import { createInterface } from 'node:readline'

const PROTOCOL = 1

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function emit(payload: Record<string, unknown>): void {
  if (process.stdout.destroyed || process.stdout.writableEnded) return
  process.stdout.write(JSON.stringify({ protocol: PROTOCOL, ...payload }) + '\n')
}

let stopSensor: (() => void) | undefined
let stopped = false

function shutdown(code = 0): void {
  if (stopped) return
  stopped = true
  try { stopSensor?.() } catch { /* ignore */ }
  stopSensor = undefined
  rl.close()
  process.exit(code)
}

function start(config: Record<string, unknown>): () => void {
  let sequence = 0
  emit({ type: 'status', message: 'Connected — waiting for a live match.' })

  // Example hook: when `config.demo === true`, emit one sample frame immediately (used by tests).
  if (config.demo === true) {
    emit({
      type: 'frame',
      sequence: ++sequence,
      atMs: Date.now(),
      facts: { phase: 'playing', round: 1, hp: 100, gold: 10 },
      rows: { board: ['Starter Unit 2/2'], options: ['Upgrade A', 'Upgrade B'] },
      extraContext: 'Demo mode frame.',
      notes: ['Replace src/connector.ts with your real log/API watcher.'],
    })
  }

  // TODO: Watch your game's log file or poll its local read-only HTTP API here,
  // and emit `{ type: 'frame', sequence: ++sequence, atMs: Date.now(), facts, rows, extraContext, notes }`.
  const timer = setInterval(() => {
    // Poll or keep alive while watching.
  }, 5000)

  return () => clearInterval(timer)
}

emit({ type: 'ready', name: 'My Game Connector', version: '1.0.0' })

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity })
rl.on('line', (line) => {
  if (!line.trim()) return
  let msg: unknown
  try {
    msg = JSON.parse(line)
  } catch {
    return
  }
  if (!isRecord(msg) || typeof msg.type !== 'string') return
  if (msg.type === 'start' && !stopSensor && !stopped) {
    stopSensor = start(isRecord(msg.config) ? msg.config : {})
  } else if (msg.type === 'stop') {
    shutdown(0)
  }
})
rl.on('close', () => shutdown(0))
