const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MAX_RAW_BYTES = 10 * 1024 * 1024; // Accept up to 10MB camera/gallery photo, compress under 5MB

export async function readAndCompressImage(
  file: File,
  maxSide = 1280,
  preservePng = false
): Promise<{ dataUrl: string; sizeLabel: string }> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Please choose a PNG, JPG, or WebP image.');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Image is too large (max 10 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  // Load into Image for resizing/compression
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = rawDataUrl;
  });

  let { width, height } = img;
  if (width > maxSide || height > maxSide) {
    const ratio = Math.min(maxSide / width, maxSide / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, sizeLabel: formatBytes(file.size) };
  }

  const usePng = preservePng && file.type === 'image/png' && file.size < 2 * 1024 * 1024;
  if (!usePng) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);

  const output = usePng
    ? canvas.toDataURL('image/png')
    : canvas.toDataURL('image/jpeg', 0.84);

  const approxBytes = Math.round(((output.length - output.indexOf(',') - 1) * 3) / 4);
  if (approxBytes > 5 * 1024 * 1024) {
    const smaller = canvas.toDataURL('image/jpeg', 0.68);
    const smallerBytes = Math.round(((smaller.length - smaller.indexOf(',') - 1) * 3) / 4);
    return { dataUrl: smaller, sizeLabel: formatBytes(smallerBytes) };
  }
  return { dataUrl: output, sizeLabel: formatBytes(approxBytes) };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
