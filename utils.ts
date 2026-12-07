import { jsPDF } from 'jspdf';
import { appConfig } from './config';

export async function fileToBase64(file: File): Promise<string> {
  if (!appConfig.carousel.allowedScreenshotMimeTypes.includes(file.type)) {
    throw new Error(
      `Unsupported image type "${file.type || 'unknown'}". Allowed: PNG, JPEG, or WebP.`
    );
  }
  if (file.size > appConfig.carousel.maxScreenshotBytes) {
    const maxMb = (appConfig.carousel.maxScreenshotBytes / (1024 * 1024)).toFixed(1);
    throw new Error(`Image "${file.name}" exceeds the ${maxMb} MB limit.`);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
}

export function detectPdfImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  const match = /^data:image\/([a-zA-Z0-9+.-]+);/i.exec(dataUrl);
  const subtype = (match?.[1] || 'png').toLowerCase();
  if (subtype === 'jpeg' || subtype === 'jpg') return 'JPEG';
  if (subtype === 'webp') return 'WEBP';
  return 'PNG';
}

export async function generatePDF(
  images: string[],
  filename: string = appConfig.carousel.pdf.defaultFilename
): Promise<void> {
  const { widthPx, heightPx } = appConfig.carousel.pdf;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'px',
    format: [widthPx, heightPx],
  });

  for (let i = 0; i < images.length; i++) {
    if (i > 0) doc.addPage();
    const imgData = images[i];
    const format = detectPdfImageFormat(imgData);
    doc.addImage(imgData, format, 0, 0, widthPx, heightPx);
  }

  doc.save(filename);
}
