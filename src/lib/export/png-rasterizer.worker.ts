type RasterRequest = { id: number; bitmap: ImageBitmap };

self.onmessage = async (event: MessageEvent<RasterRequest>) => {
  const { id, bitmap } = event.data;

  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('bitmaprenderer');
    if (!context) throw new Error('Could not create an export canvas.');
    context.transferFromImageBitmap(bitmap);

    const blob = await canvas.convertToBlob({ type: 'image/png' });
    self.postMessage({ id, blob });
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    bitmap.close();
  }
};
