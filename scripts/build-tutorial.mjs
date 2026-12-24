import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { lessons, sources } from '../tutorial/content.mjs';
import { tutorialEvidence } from './tutorial-evidence.mjs';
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
const bundle = await build({ entryPoints: ['tutorial/browser.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', legalComments: 'none' });
let html = await readFile('tutorial/template.html', 'utf8');
const replacements = {
  NAV: lessons.map(l => `<a href="#${l.id}">${escape(l.title)}</a>`).join('\n'),
  LESSONS: parts.join('\n'), MATRIX: matrix, LESSON_COUNT: String(lessons.length),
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
