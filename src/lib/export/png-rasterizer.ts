type RasterResponse = { id: number; blob?: Blob; error?: string };

let worker: Worker | undefined;
let requestId = 0;
const pending = new Map<
  number,
  { resolve: (blob: Blob) => void; reject: (error: Error) => void }
>();

function getWorker() {
  if (worker) return worker;

  worker = new Worker(new URL('./png-rasterizer.worker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', (event: MessageEvent<RasterResponse>) => {
    const request = pending.get(event.data.id);
    if (!request) return;
    pending.delete(event.data.id);

    if (event.data.error) {
      request.reject(new Error(event.data.error));
    } else if (event.data.blob) {
      request.resolve(event.data.blob);
    } else {
      request.reject(new Error('PNG rasterizer returned no image.'));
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

export async function rasterizeSvgToPng(svg: Blob, scale: number) {
  const image = new Image();
  // Draw the self-contained SVG directly so embedded HTML can be included in the PNG.
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await svg.text())}`;
  await image.decode();
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create an export canvas.');
  context.drawImage(image, 0, 0, width, height);
  const bitmap = canvas.transferToImageBitmap();

  const id = ++requestId;
  return new Promise<Blob>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      getWorker().postMessage({ id, bitmap }, [bitmap]);
    } catch (error) {
      bitmap.close();
      pending.delete(id);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
