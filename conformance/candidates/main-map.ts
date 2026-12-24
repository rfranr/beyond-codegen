import { MapCandidate } from './map.ts';
import { serve } from './runner.ts';
await serve(configuration => new MapCandidate(configuration));
