/**
 * Starter read-only HeySimp Connector Protocol v1 sensor built with @heysimp/module-sdk.
 *
 * Replace the sample polling logic inside `start()` with your game's local log
 * watcher or read-only local API client (never read game memory or send inputs).
 */
import { runConnector } from '@heysimp/module-sdk'

runConnector({
  name: 'My Game Connector',
  version: '1.1.0',
  start(ctx) {
    ctx.status('Connected — waiting for a live match.')

    // Example hook: when `config.demo === true` or `HEYSIMP_DEMO=1`, emit a 3-step live demo
    // (initial lobby state -> match start reaction -> repeated playing state that stays quiet).
    if (ctx.config.demo === true || process.env.HEYSIMP_DEMO === '1') {
      const baseMs = Date.now()
      ctx.frame({
        atMs: baseMs,
        facts: { phase: 'lobby', round: 1, hp: 100, gold: 0 },
        notes: ['Demo step 1: initial lobby state (stays quiet).'],
      })
      ctx.frame({
        atMs: baseMs + 1000,
        facts: { phase: 'playing', round: 1, hp: 100, gold: 10 },
        rows: { board: ['Starter Unit 2/2'], options: ['Upgrade A', 'Upgrade B'] },
        extraContext: 'Demo mode frame.',
        notes: ['Demo step 2: match started (triggers match-started rule).'],
      })
      ctx.frame({
        atMs: baseMs + 2000,
        facts: { phase: 'playing', round: 2, hp: 95, gold: 25 },
        rows: { board: ['Starter Unit 2/2'], options: ['Upgrade B'] },
        notes: ['Demo step 3: continued play (stays quiet because match-started is oncePerRun).'],
      })
    }

    // TODO: Watch your game's log file or poll its local read-only HTTP API here,
    // and call `ctx.frame({ facts, rows, extraContext, notes })` on live state changes.
    const timer = setInterval(() => {
      // Poll or keep alive while watching.
    }, 5000)

    return () => clearInterval(timer)
  },
})
