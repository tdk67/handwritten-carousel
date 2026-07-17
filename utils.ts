
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
}

export async function generatePDF(images: string[], filename: string = 'carousel.pdf') {
  // @ts-ignore - jsPDF is loaded via CDN
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'px',
    format: [800, 1066] // 3:4 aspect ratio
  });

  for (let i = 0; i < images.length; i++) {
    if (i > 0) doc.addPage();
    const imgData = images[i];
    doc.addImage(imgData, 'PNG', 0, 0, 800, 1066);
  }

  doc.save(filename);
}
