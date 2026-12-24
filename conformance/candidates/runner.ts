import { createInterface } from 'node:readline';
import type { Request, Response, Candidate, Configuration } from '../interface.ts';
export async function serve(factory: (configuration: Configuration) => Candidate): Promise<void> {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    const request = JSON.parse(line) as Request;
    const candidate = factory(request.configuration); // Each independent trace starts fresh.
    const response: Response = { initial: candidate.observe(), events: [] };
    for (const command of request.commands) {
      const result = candidate.execute(command);
      response.events.push({ command, result, view: candidate.observe() });
    }
    process.stdout.write(JSON.stringify(response) + '\n');
  }
}
