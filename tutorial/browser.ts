import { initial, transition, used, type Command } from '../src/domain.ts';
import { simulate, type Buyer } from '../examples/simulation.ts';
import type { Response as WireResponse } from '../conformance/interface.ts';
const element = <T extends HTMLElement>(id: string) => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing tutorial element: ${id}`);
  return node as T;
};
const input = (id: string) => element<HTMLInputElement>(id);
const select = (id: string) => element<HTMLSelectElement>(id);
let state = initial(2);
function renderState() {
  element('play-state').textContent = JSON.stringify(state, null, 2);
  element('play-stats').textContent = `${used(state)} / ${state.capacity} active · ${state.receipts.length} receipts`;
}
element('reservation-form').addEventListener('submit', event => {
  event.preventDefault();
  const kind = select('play-kind').value as Command['kind'];
  const common = { id: input('play-id').value, key: input('play-key').value };
  const command: Command = kind === 'reserve' ? { ...common, kind, quantity: Number(input('play-quantity').value) } : { ...common, kind };
  let response: string;
  try {
    const result = transition(state, command, input('play-defect').checked);
    state = result.state; response = JSON.stringify(result.result);
  } catch (error) { response = `Rejected: ${(error as Error).message}`; }
  element('play-result').textContent = response;
  const item = document.createElement('li');
  item.textContent = `${command.key}: ${command.kind} ${command.id} → ${response}`;
  element('play-log').prepend(item);
  renderState();
});
element('play-reset').addEventListener('click', () => {
  try {
    const next = initial(Number(input('play-capacity').value));
    if (next.capacity > 20) throw new Error('Playground capacity limited to 20');
    state = next; element('play-log').replaceChildren(); element('play-result').textContent = 'State reset.'; renderState();
  } catch (error) { element('play-result').textContent = `Rejected: ${(error as Error).message}`; }
});
renderState();

const replay: Buyer[] = ['alice', 'bob', 'alice', 'bob'];
let visible = 0;
function renderRace() {
  const outcome = simulate(replay.slice(0, visible), select('race-policy').value === 'broken');
  const rows = outcome.events.map(event => {
    const row = document.createElement('tr');
    for (const value of [event.tick, event.buyer, event.phase, event.observed, event.used]) {
      const cell = document.createElement('td'); cell.textContent = String(value); row.append(cell);
    }
    return row;
  });
  element('race-events').replaceChildren(...rows);
  element('race-result').textContent = visible === 0 ? 'Ready to replay.'
    : outcome.violation ? 'Oversell detected: 2 active tickets, capacity 1.'
    : visible === 4 ? 'Safe in this replay: 1 active ticket, second buyer sold-out.'
    : `${visible} of 4 events replayed. Capacity still respected.`;
  element<HTMLButtonElement>('race-step').disabled = visible === 4;
}
element('race-step').addEventListener('click', () => { visible = Math.min(4, visible + 1); renderRace(); });
element('race-run').addEventListener('click', () => { visible = 4; renderRace(); });
element('race-reset').addEventListener('click', () => { visible = 0; renderRace(); });
select('race-policy').addEventListener('change', () => { visible = 0; renderRace(); });
renderRace();

const storageKey = 'beyond-codegen.checklist.v1';
let completed: string[] = [];
try {
  const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) completed = saved.filter((v): v is string => typeof v === 'string');
} catch { /* file:// or privacy settings may disallow local storage; interactions still work. */ }
const checks = [...document.querySelectorAll<HTMLInputElement>('[data-complete]')];
for (const check of checks) check.checked = completed.includes(check.dataset.complete!);
function updateProgress() {
  completed = checks.filter(c => c.checked).map(c => c.dataset.complete!);
  element<HTMLProgressElement>('progress').value = completed.length;
  element('progress-text').textContent = `${completed.length} of ${checks.length} marked complete`;
  try { localStorage.setItem(storageKey, JSON.stringify(completed)); } catch { /* Optional local persistence. */ }
}
for (const check of checks) check.addEventListener('change', updateProgress);
element('clear-progress').addEventListener('click', () => { for (const check of checks) check.checked = false; updateProgress(); });
updateProgress();

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-quiz]')) {
  button.addEventListener('click', () => {
    const quiz = button.closest<HTMLElement>('.quiz')!;
    const chosen = quiz.querySelector<HTMLInputElement>('input:checked');
    const feedback = quiz.querySelector<HTMLElement>('.feedback')!;
    feedback.textContent = !chosen ? 'Choose an answer first.' : chosen.value === button.dataset.correct
      ? `Correct. ${button.dataset.why}` : `Not quite. ${button.dataset.why}`;
  });
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  button.addEventListener('click', async () => {
    const code = document.getElementById(button.dataset.copy!)!;
    try { await navigator.clipboard.writeText(code.textContent ?? ''); button.textContent = 'Copied'; }
    catch { button.textContent = 'Select the code to copy'; }
  });
}
type EvidenceTrace = { id: string; label: string; expected: WireResponse; observed: WireResponse };
type Evidence = { available: false; note: string } | { available: true; states: number; inputs: number; traces: EvidenceTrace[] };
const evidence = JSON.parse(element('refinement-evidence').textContent!) as Evidence;
function stable(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stable((value as Record<string, unknown>)[key])).join(',') + '}';
  return JSON.stringify(value) ?? 'undefined';
}
if (!evidence.available) {
  element('conformance-meta').textContent = evidence.note;
  for (const id of ['conformance-case', 'conformance-step', 'conformance-run', 'conformance-reset'])
    element<HTMLButtonElement | HTMLSelectElement>(id).disabled = true;
  element('conformance-result').textContent = 'Source and exercises are available; no recorded candidate verdict is asserted.';
} else {
  const data = evidence;
  let shown = 0;
  element('conformance-meta').textContent = `Embedded observations checked against a TLC-evaluated graph: ${data.states.toLocaleString('en-US')} states, ${data.inputs} inputs. Map, event and original-domain candidates see the same inputs and authority as the mutants.`;
  for (const trace of data.traces) {
    const option = document.createElement('option'); option.value = trace.id; option.textContent = trace.label;
    select('conformance-case').append(option);
  }
  function renderConformance() {
    const trace = data.traces.find(t => t.id === select('conformance-case').value)!;
    const rows = trace.expected.events.slice(0, shown).map((expected, index) => {
      const observed = trace.observed.events[index];
      const matches = stable(expected) === stable(observed);
      const row = document.createElement('tr');
      for (const text of [String(index), `${expected.command.kind} ${expected.command.id} / ${expected.command.key}`, expected.result, observed?.result ?? '(missing)', matches ? 'Matches specification' : 'MISMATCH']) {
        const cell = document.createElement('td'); cell.textContent = text; row.append(cell);
      }
      return row;
    });
    element('conformance-events').replaceChildren(...rows);
    const firstMismatch = trace.expected.events.slice(0, shown).findIndex((expected, i) => stable(expected) !== stable(trace.observed.events[i]));
    element('conformance-result').textContent = stable(trace.expected.initial) !== stable(trace.observed.initial)
      ? 'Nonconforming initial public observation.'
      : firstMismatch >= 0 ? `Nonconforming observed trace at event ${firstMismatch} (zero-based). A valid inventory alone does not excuse a wrong reply.`
      : shown === trace.expected.events.length ? 'This recorded trace conforms. Not a universal program-refinement proof.'
      : `${shown} of ${trace.expected.events.length} observed events checked; no mismatch in this prefix. Remaining events are unexamined.`;
    element('conformance-json').textContent = JSON.stringify({ expected: trace.expected, observed: trace.observed }, null, 2);
    element<HTMLButtonElement>('conformance-step').disabled = shown === trace.expected.events.length;
  }
  select('conformance-case').addEventListener('change', () => { shown = 0; renderConformance(); });
  element('conformance-step').addEventListener('click', () => {
    const trace = data.traces.find(t => t.id === select('conformance-case').value)!;
    shown = Math.min(shown + 1, trace.expected.events.length); renderConformance();
  });
  element('conformance-run').addEventListener('click', () => {
    shown = data.traces.find(t => t.id === select('conformance-case').value)!.expected.events.length; renderConformance();
  });
  element('conformance-reset').addEventListener('click', () => { shown = 0; renderConformance(); });
  renderConformance();
}

input('lesson-search').addEventListener('input', () => {
  const query = input('lesson-search').value.trim().toLowerCase();
  const articles = [...document.querySelectorAll<HTMLElement>('article[data-lesson]')];
  let matches = 0;
  for (const article of articles) {
    article.hidden = Boolean(query) && !(article.textContent ?? '').toLowerCase().includes(query);
    if (!article.hidden) matches++;
  }
  element('search-result').textContent = query ? `${matches} of ${articles.length} lessons match. Clear search to restore all lessons.` : '';
});
