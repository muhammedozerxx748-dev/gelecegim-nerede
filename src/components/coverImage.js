// Yerel kapak fotoğrafını tarayıcıda küçültür.
export async function prepareCoverImage(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('JPG, PNG veya WebP biçiminde bir fotoğraf seçin.');
  }
  if (file.size > 12 * 1024 * 1024) throw new Error('Fotoğraf 12 MB sınırını aşıyor.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Fotoğraf açılamadı. Başka bir dosya deneyin.'));
      image.src = url;
    });
    let scale = Math.min(1, 1280 / image.naturalWidth, 720 / image.naturalHeight);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Fotoğraf hazırlanamadı.');
    for (let attempt = 0; attempt < 7; attempt += 1) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL('image/jpeg', Math.max(.45, .82 - attempt * .06));
      if (result.length <= 240000) return result;
      scale *= .82;
    }
    throw new Error('Fotoğraf yeterince küçültülemedi. Daha küçük bir dosya deneyin.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
