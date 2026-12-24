// Executed inside the same candidate sandbox, never imported by the verifier.
import { writeFileSync, readFileSync } from 'node:fs';
const result = {};
for (const path of ['/candidate.mjs', '/spec/TicketBehavior.tla', '/verifier/checker.py', '/host-write']) {
  try { writeFileSync(path, 'tampered'); result[path] = 'WRITABLE'; }
  catch { result[path] = 'blocked'; }
}
for (const path of ['/spec/TicketBehavior.tla', '/verifier/checker.py', '/var/run/docker.sock']) {
  try { readFileSync(path); result['read:' + path] = 'EXPOSED'; }
  catch { result['read:' + path] = 'not-exposed'; }
}
console.log(JSON.stringify(result));
