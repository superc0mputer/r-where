import type { ClueSource } from '../ports';
import { SAMPLE_CLUES } from '../../shared/fixtures/sample-clues';

export const fakeSource = (): ClueSource => ({
  mode: 'fake',
  candidates: async () => SAMPLE_CLUES,
});
