import { EventCandidate } from './events.ts';
import { serve } from './runner.ts';
await serve(configuration => new EventCandidate(configuration));
