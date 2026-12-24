import { ReferenceCandidate } from './reference.ts';
import { serve } from './runner.ts';
await serve(configuration => new ReferenceCandidate(configuration));
