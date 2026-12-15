"use strict";

// node_modules/@heysimp/module-sdk/src/protocol.mjs
var import_node_readline = require("node:readline");
var CONNECTOR_PROTOCOL_VERSION = 1;
var MAX_CONNECTOR_LINE_BYTES = 128 * 1024;
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function runConnector(definition, io = { input: process.stdin, output: process.stdout, exit: (code) => process.exit(code) }) {
  let sequence = 0;
  let started = false;
  let stopFn = null;
  let stopped = false;
  function emit(payload) {
    if (stopped || io.output.destroyed || io.output.writableEnded) return;
    io.output.write(JSON.stringify({ protocol: CONNECTOR_PROTOCOL_VERSION, ...payload }) + "\n");
  }
  function shutdown(code = 0) {
    if (stopped) return;
    stopped = true;
    try {
      stopFn?.();
    } catch {
    }
    stopFn = null;
    rl.close();
    if (typeof io.exit === "function") io.exit(code);
  }
  const ctx = {
    frame(data) {
      emit({
        type: "frame",
        sequence: ++sequence,
        atMs: typeof data.atMs === "number" ? data.atMs : Date.now(),
        facts: data.facts ?? {},
        ...data.rows ? { rows: data.rows } : {},
        ...data.extraContext ? { extraContext: String(data.extraContext).slice(0, 1500) } : {},
        ...Array.isArray(data.notes) && data.notes.length ? { notes: data.notes.slice(0, 16) } : {}
      });
    },
    status(message) {
      emit({ type: "status", message: message ? String(message).slice(0, 400) : null });
    },
    stale(message) {
      emit({ type: "stale", message: String(message).slice(0, 400) });
    },
    error(message, fatal = false) {
      emit({ type: "error", message: String(message).slice(0, 400), fatal: Boolean(fatal) });
      if (fatal) shutdown(1);
    }
  };
  emit({
    type: "ready",
    name: definition.name || "HeySimp Connector",
    version: definition.version || "1.0.0"
  });
  const rl = (0, import_node_readline.createInterface)({ input: io.input, crlfDelay: Infinity });
  rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    if (!isRecord(msg) || typeof msg.type !== "string") return;
    if (msg.type === "start" && !started && !stopped) {
      started = true;
      try {
        const result = definition.start({
          ...ctx,
          runId: typeof msg.runId === "string" ? msg.runId : "run-1",
          sourceId: typeof msg.sourceId === "string" ? msg.sourceId : "connector",
          generation: typeof msg.generation === "number" ? msg.generation : 1,
          config: isRecord(msg.config) ? msg.config : {}
        });
        if (result && typeof result.then === "function") {
          result.then(
            (cleanup) => {
              if (stopped) {
                try {
                  if (typeof cleanup === "function") cleanup();
                } catch {
                }
                return;
              }
              stopFn = typeof cleanup === "function" ? cleanup : () => {
              };
            },
            (err) => {
              ctx.error(err instanceof Error ? err.message : String(err), true);
            }
          );
        } else {
          stopFn = typeof result === "function" ? result : () => {
          };
        }
      } catch (err) {
        ctx.error(err instanceof Error ? err.message : String(err), true);
      }
    } else if (msg.type === "stop") {
      shutdown(0);
    }
  });
  rl.on("close", () => shutdown(0));
  return { stop: () => shutdown(0) };
}

// node_modules/@heysimp/module-sdk/src/moduleValidator.mjs
var PACK_BYTE_LIMIT = 256 * 1024;

// src/connector.ts
runConnector({
  name: "My Game Connector",
  version: "1.1.0",
  start(ctx) {
    ctx.status("Connected \u2014 waiting for a live match.");
    if (ctx.config.demo === true || process.env.HEYSIMP_DEMO === "1") {
      const baseMs = Date.now();
      ctx.frame({
        atMs: baseMs,
        facts: { phase: "lobby", round: 1, hp: 100, gold: 0 },
        notes: ["Demo step 1: initial lobby state (stays quiet)."]
      });
      ctx.frame({
        atMs: baseMs + 1e3,
        facts: { phase: "playing", round: 1, hp: 100, gold: 10 },
        rows: { board: ["Starter Unit 2/2"], options: ["Upgrade A", "Upgrade B"] },
        extraContext: "Demo mode frame.",
        notes: ["Demo step 2: match started (triggers match-started rule)."]
      });
      ctx.frame({
        atMs: baseMs + 2e3,
        facts: { phase: "playing", round: 2, hp: 95, gold: 25 },
        rows: { board: ["Starter Unit 2/2"], options: ["Upgrade B"] },
        notes: ["Demo step 3: continued play (stays quiet because match-started is oncePerRun)."]
      });
    }
    const timer = setInterval(() => {
    }, 5e3);
    return () => clearInterval(timer);
  }
});
