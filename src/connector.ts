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

    // Example hook: when `config.demo === true`, emit one sample frame immediately (used by tests).
    if (ctx.config.demo === true) {
      ctx.frame({
        facts: { phase: 'playing', round: 1, hp: 100, gold: 10 },
        rows: { board: ['Starter Unit 2/2'], options: ['Upgrade A', 'Upgrade B'] },
        extraContext: 'Demo mode frame.',
        notes: ['Replace src/connector.ts with your real log/API watcher.'],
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
