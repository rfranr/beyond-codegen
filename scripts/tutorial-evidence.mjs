// Optional display data is derived from actual TLC output and recorded candidates.
// This is an educational display adapter, not an independent ticket oracle.
import { readFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
const canonical = value => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
async function line(path, index) {
  const stream = createReadStream(path);
  const reader = createInterface({ input: stream, crlfDelay: Infinity });
  let count = 0;
  try { for await (const text of reader) if (count++ === index) return JSON.parse(text); }
  finally { reader.close(); stream.destroy(); }
  throw new Error(`Missing observed evidence line ${index} in ${path}`);
}
export async function tutorialEvidence(disabled = false) {
  const base = 'artifacts/conformance/';
  let graph;
  if (!disabled) {
    try { graph = JSON.parse(await readFile(base + 'graph.json', 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (!graph) return { available: false, note: 'No conformance evidence embedded. Run npm run verify:conformance, then npm run tutorial. All lesson explanations and source listings remain available.' };
  const replay = JSON.parse(await readFile(base + 'replay-mutant-bounded-depth-3-failure.json', 'utf8'));
  const delayed = JSON.parse(await readFile(base + 'delayed-mutant-sampled-seed-20261224-failure.json', 'utf8'));
  const cases = [
    ['map', 'Map candidate · same retry scenario', replay.commands, await line(base + 'map-bounded-depth-3.ndjson', replay.case)],
    ['events', 'Event candidate · same retry scenario', replay.commands, await line(base + 'events-bounded-depth-3.ndjson', replay.case)],
    ['reference', 'Original domain adapter · same retry scenario', replay.commands, await line(base + 'reference-bounded-depth-3.ndjson', replay.case)],
    ['replay', 'Replay mutant · current status is not original response', replay.commands, replay.observed],
    ['delayed', 'Delayed mutant · fails after all short tests pass', delayed.commands, delayed.observed]
  ];
  const traces = cases.map(([id, label, commands, observed]) => {
    let state = graph.initial;
    const expected = { initial: graph.nodes[state].view, events: [] };
    for (const command of commands) {
      const edge = graph.nodes[state].edges.find(edge => canonical(edge.command) === canonical(command));
      if (!edge) throw new Error('Recorded evidence has an input outside current specification graph');
      state = edge.to;
      expected.events.push({ command, result: edge.result, view: graph.nodes[state].view });
    }
    return { id, label, commands, observed, expected };
  });
  return { available: true, states: graph.nodes.length, inputs: graph.commands.length, traces };
}
