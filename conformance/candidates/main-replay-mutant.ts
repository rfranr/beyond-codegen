import { ReplayMutant } from './mutants.ts';
import { serve } from './runner.ts';
await serve(configuration => new ReplayMutant(configuration));
