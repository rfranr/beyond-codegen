import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { lessons, sources } from '../tutorial/content.mjs';
import { tutorialEvidence } from './tutorial-evidence.mjs';
import { polyglotEvidence } from './polyglot-tutorial-evidence.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
let codeId = 0;
async function source(path) {
  const id = `source-${codeId++}`;
  return `<details class="source"><summary>${escape(path)} · complete source</summary><div class="copy-row"><button type="button" class="secondary" data-copy="${id}">Copy code</button></div><pre><code id="${id}">${escape(await readFile(path, 'utf8'))}</code></pre></details>`;
}
const parts = [];
for (const lesson of lessons) {
  const quiz = lesson.quiz;
  parts.push(`<article id="${lesson.id}" data-lesson>
    <div class="lesson-meta"><span class="badge">${escape(lesson.tag)}</span><label><input type="checkbox" data-complete="${lesson.id}"> Mark complete</label></div>
    <h2>${escape(lesson.title)}</h2>
    <h3>The problem</h3><p>${escape(lesson.problem)}</p>
    <h3>A concrete failure</h3><p>${escape(lesson.scenario)}</p>
    <div class="flow" role="img" aria-label="${escape(lesson.flow.join(' → '))}">${lesson.flow.map(s => `<span>${escape(s)}</span>`).join('<b aria-hidden="true">→</b>')}</div>
    <h3>The technique</h3><p>${escape(lesson.technique)}</p>
    <h3>Run it</h3><pre><code>${escape(lesson.command)}</code></pre><p>${escape(lesson.expected)}</p>
    <h3>Introduce the defect</h3><p>${escape(lesson.defect)}</p>
    <h3>What was established</h3><p>${escape(lesson.guarantees)}</p>
    <div class="note warning"><strong>Boundary of the guarantee.</strong> ${escape(lesson.limits)}</div>
    <h3>Compared with earlier modules</h3><p>${escape(lesson.compare)}</p>
    <h3>Executable source</h3>${(await Promise.all(lesson.files.map(source))).join('\n')}
    <div class="exercise"><h3>Try it yourself</h3><p>${escape(lesson.exercise)}</p><details class="answer"><summary>Reason through the answer</summary><p>${escape(lesson.answer)}</p></details></div>
    <div class="quiz"><fieldset><legend>${escape(quiz.question)}</legend>${quiz.options.map((answer, i) => `<label><input type="radio" name="quiz-${lesson.id}" value="${i}"> ${escape(answer)}</label>`).join('')}</fieldset><button type="button" data-quiz="${lesson.id}" data-correct="${quiz.correct}" data-why="${escape(quiz.why)}">Check answer</button><p class="feedback" aria-live="polite"></p></div>
  </article>`);
}
const matrixLines = (await readFile('docs/comparison.md', 'utf8')).split('\n').filter(line => line.startsWith('|'));
const matrixRows = matrixLines.map(line => line.split('|').slice(1, -1).map(s => s.trim())).filter(cells => !cells.every(c => /^[-: ]+$/.test(c)));
const header = matrixRows.shift();
const matrix = `<div class="table-scroll"><table><caption>Evidence, limits and practical costs in this lab</caption><thead><tr>${header.map(c => `<th scope="col">${escape(c)}</th>`).join('')}</tr></thead><tbody>${matrixRows.map(row => `<tr>${row.map(c => `<td>${escape(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const polyglot = await polyglotEvidence(process.argv.includes('--without-evidence'));
const guardSources = [
  ['TypeScript', 'conformance/candidates/map.ts', "else if (slot.status === 'confirmed')"],
  ['Rust', 'conformance/polyglot/rust/main.rs', '(Kind::Cancel, Confirmed) if !mutant'],
  ['F#', 'conformance/polyglot/fsharp/Domain.fs', '| Cancel, Confirmed _ when not mutant'],
  ['Java', 'conformance/polyglot/java/TicketCandidate.java', 'b.status().equals("confirmed") && !mutant']
];
const guards = (await Promise.all(guardSources.map(async ([name, path, marker]) => {
  const line = (await readFile(path, 'utf8')).split('\n').find(line => line.includes(marker));
  if (!line) throw new Error(`Missing comparison excerpt in ${path}`);
  return `<h3>${escape(name)} · ${escape(path)}</h3><pre data-guard-source="${escape(path)}"><code>${escape(line.trim())}</code></pre>`;
}))).join('\n');
let polyglotTable = `<p id="polyglot-meta" class="note">${escape(polyglot.note ?? '')}</p>`;
if (polyglot.available) {
  const { results, extra, failure } = polyglot;
  const rows = ['typescript', 'rust', 'fsharp', 'java'].map(name => {
    const campaigns = results.campaigns.filter(row => row.candidate === name);
    const cells = ['bounded-depth-3', 'sampled-seed-20261224', 'transition-cover'].map(campaign => {
      const row = campaigns.find(row => row.campaign === campaign);
      if (!row) throw new Error(`Missing ${name}/${campaign} evidence`);
      return `<td>${row.conforms ? 'PASS' : 'REJECTED'} · ${row.traces.toLocaleString('en-US')} traces · ${row.seconds} s</td>`;
    }).join('');
    const mutants = results.campaigns.filter(row => row.candidate === name + '-mutant');
    const verdict = name === 'typescript' ? 'Existing replay/delayed controls in module 9' : mutants.length === 3 && mutants.every(row => !row.conforms) ? 'REJECTED in all 3 campaigns' : 'Unexpected mutant evidence';
    return `<tr data-polyglot-language="${name}"><th scope="row">${escape(name)}</th><td>${results.sourceMetrics[name].physicalLines}</td>${cells}<td>${escape(verdict)}</td></tr>`;
  }).join('');
  const unavailable = extra ? Object.values(extra).filter(value => value && typeof value === 'object' && 'status' in value).map(value => value.status).join('; ') : '';
  const extraRows = extra ? Object.entries(extra).filter(([, value]) => value && typeof value === 'object' && 'exit' in value).map(([name, value]) => `<tr><th scope="row">${escape(name)}</th><td>${value.exit}</td><td>${value.seconds}</td></tr>`).join('') : '';
  polyglotTable = `<p id="polyglot-meta" class="note">Actual recorded results: ${results.specStates.toLocaleString('en-US')} specification states, ${results.inputs} inputs. Runtime probes passed for ${escape(results.sandboxProbes.join(', '))}. One warm local run; wall times include startup, I/O and checker, not a language benchmark.</p>
  <div class="table-scroll"><table id="polyglot-results"><caption>Identical specification-derived campaigns; physical source lines include wire/transport and comments</caption><thead><tr><th>Implementation</th><th>Lines</th><th>Depth 0..3</th><th>Seeded walks</th><th>Transition cover</th><th>Cancellation mutant</th></tr></thead><tbody>${rows}</tbody></table></div>
  <h3>Additional checks · distinct scopes</h3>${unavailable ? `<p class="note warning">Unavailable tools: ${escape(unavailable)}</p>` : ''}${extraRows ? `<div class="table-scroll"><table id="polyglot-extra-results"><caption>Actual process exits and wall seconds; bad cases are expected rejections (RAC catches its expected exception)</caption><thead><tr><th>Run</th><th>Exit</th><th>Seconds</th></tr></thead><tbody>${extraRows}</tbody></table></div><p>${escape(extra.scope)}</p>` : '<p>No additional proof/property evidence embedded. Run npm run verify:polyglot:extra and rebuild.</p>'}
  <details class="answer"><summary>Actual Rust cancellation-mutant counterexample (same defect rejected in F# and Java)</summary><pre id="polyglot-failure">${escape(JSON.stringify(failure, null, 2))}</pre></details>
  <details class="answer"><summary>Runtime images, versions, request/source/spec hashes and exact measurements</summary><pre>${escape(JSON.stringify({ results, extra }, null, 2))}</pre></details>`;
}
const polyglotPanel = `<section class="panel" id="polyglot-evidence"><span class="eyebrow">Cross-language evidence · no language-specific oracle</span><h2>Same policy, four runtimes</h2><div class="flow" role="img" aria-label="Trusted host builds payloads; restricted runtimes emit traces; unchanged checker judges traces"><span>Trusted builds → own payload only</span><b>→</b><span>Native / .NET / JVM / Node</span><b>→</b><span>Public traces → unchanged checker</span></div>${polyglotTable}<h3>Code comparison · actual confirmed-cancellation guards</h3><p>All four need an explicit policy guard. Compiling a well-typed mutant is not evidence that the policy is satisfied. Complete sources and the comparative report are in module 10.</p>${guards}<div class="note warning">Ordinary types constrain shapes. Runtime contracts check executed inputs. Kani/OpenJML prove stated arithmetic source obligations under assumptions. External conformance tests observed ticket traces. None is a full universal compiled-program refinement proof.</div></section>`;
const bundle = await build({ entryPoints: ['tutorial/browser.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', legalComments: 'none' });
let html = await readFile('tutorial/template.html', 'utf8');
const replacements = {
  NAV: lessons.map(l => `<a href="#${l.id}">${escape(l.title)}</a>`).join('\n'),
  LESSONS: parts.join('\n'), MATRIX: matrix, LESSON_COUNT: String(lessons.length), POLYGLOT: polyglotPanel,
  POLYGLOT_EVIDENCE: JSON.stringify(polyglot).replaceAll('<', '\\u003c'),
  EVIDENCE: JSON.stringify(await tutorialEvidence(process.argv.includes('--without-evidence'))).replaceAll('<', '\\u003c'),
  SOURCES: sources.map(([label, url, note]) => `<li><a href="${escape(url)}" target="_blank" rel="noreferrer">${escape(label)}</a><small>${escape(note)}</small></li>`).join('\n'),
  BROWSER: bundle.outputFiles[0].text.replace(/<\/script/gi, '\\x3c/script'),
  README: escape(await readFile('README.md', 'utf8')),
  RUNNERS: (await Promise.all(['scripts/setup-tools.py', 'scripts/verify-formal.py', 'scripts/verify-otp.sh', 'src/demo.ts'].map(source))).join('\n')
};
for (const [key, value] of Object.entries(replacements)) html = html.replaceAll(`{{${key}}}`, () => value);
if (/\{\{[A-Z_]+\}\}/.test(html)) throw new Error('Unexpanded tutorial placeholder');
await mkdir('artifacts', { recursive: true });
await writeFile('artifacts/tutorial.html', html);
console.log(`Built artifacts/tutorial.html (${Buffer.byteLength(html).toLocaleString('en-US')} bytes; ${lessons.length} lessons; ${codeId} embedded source listings). Open directly in a browser.`);
