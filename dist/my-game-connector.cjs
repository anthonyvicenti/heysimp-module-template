"use strict";

// src/connector.ts
var import_node_readline = require("node:readline");
var PROTOCOL = 1;
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function emit(payload) {
  if (process.stdout.destroyed || process.stdout.writableEnded) return;
  process.stdout.write(JSON.stringify({ protocol: PROTOCOL, ...payload }) + "\n");
}
var stopSensor;
var stopped = false;
function shutdown(code = 0) {
  if (stopped) return;
  stopped = true;
  try {
    stopSensor?.();
  } catch {
  }
  stopSensor = void 0;
  rl.close();
  process.exit(code);
}
function start(config) {
  let sequence = 0;
  emit({ type: "status", message: "Connected \u2014 waiting for a live match." });
  if (config.demo === true) {
    emit({
      type: "frame",
      sequence: ++sequence,
      atMs: Date.now(),
      facts: { phase: "playing", round: 1, hp: 100, gold: 10 },
      rows: { board: ["Starter Unit 2/2"], options: ["Upgrade A", "Upgrade B"] },
      extraContext: "Demo mode frame.",
      notes: ["Replace src/connector.ts with your real log/API watcher."]
    });
  }
  const timer = setInterval(() => {
  }, 5e3);
  return () => clearInterval(timer);
}
emit({ type: "ready", name: "My Game Connector", version: "1.0.0" });
var rl = (0, import_node_readline.createInterface)({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  if (!isRecord(msg) || typeof msg.type !== "string") return;
  if (msg.type === "start" && !stopSensor && !stopped) {
    stopSensor = start(isRecord(msg.config) ? msg.config : {});
  } else if (msg.type === "stop") {
    shutdown(0);
  }
});
rl.on("close", () => shutdown(0));
