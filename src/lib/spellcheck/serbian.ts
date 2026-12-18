import type { SpellcheckIssue } from './serbian.engine';

export type { SpellcheckIssue } from './serbian.engine';

type WorkerResponse = {
  id: number;
  issues?: SpellcheckIssue[];
  error?: string;
};

let worker: Worker | undefined;
let requestId = 0;
const pending = new Map<number, { resolve: (issues: SpellcheckIssue[]) => void; reject: (error: Error) => void }>();

function getWorker() {
  if (worker) return worker;

  worker = new Worker(new URL('./serbian.worker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
    const request = pending.get(event.data.id);
    if (!request) return;
    pending.delete(event.data.id);

    if (event.data.error) {
      request.reject(new Error(event.data.error));
    } else {
      request.resolve(event.data.issues ?? []);
    }
  });
  worker.addEventListener('error', (event) => {
    const failedWorker = worker;
    worker = undefined;
    failedWorker?.terminate();
    for (const request of pending.values()) request.reject(new Error(event.message));
    pending.clear();
  });

  return worker;
}

export function checkSerbianLatinText(value: string) {
  const id = ++requestId;
  return new Promise<SpellcheckIssue[]>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      getWorker().postMessage({ id, value });
    } catch (error) {
      pending.delete(id);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
