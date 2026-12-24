import { DelayedMutant } from './mutants.ts';
import { serve } from './runner.ts';
await serve(configuration => new DelayedMutant(configuration));
