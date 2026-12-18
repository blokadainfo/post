import { checkSerbianLatinText } from './serbian.engine';

self.onmessage = async (event: MessageEvent<{ id: number; value: string }>) => {
  const { id, value } = event.data;

  try {
    const issues = await checkSerbianLatinText(value);
    self.postMessage({ id, issues });
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
