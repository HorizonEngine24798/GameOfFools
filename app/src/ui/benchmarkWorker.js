import { runAllTests, runDifficultyBenchmark } from '../tests/suite.js';

self.onmessage = ({ data }) => {
  try {
    const results = data.kind === 'tests'
      ? runAllTests((checks) => self.postMessage({ checks }))
      : runDifficultyBenchmark(data.gameId, 16);
    self.postMessage({ results });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
