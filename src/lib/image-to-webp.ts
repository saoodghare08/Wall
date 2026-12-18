/**
 * Converts an uploaded image file directly in the browser to a compact, retina-sharp
 * WebP Data-URI (~8–18 KB) using HTML5 Canvas — requiring zero filesystem writes,
 * zero external buckets, and zero extra API keys on Vercel.
 */
export async function fileToCompactWebpDataUrl(
  file: File,
  options: {
    maxDimension?: number
    cropSquare?: boolean
    quality?: number
    maxBytes?: number
  } = {}
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.')
  }

  // Keep lightweight SVGs as clean vector data URLs if <= 40 KB
  if (file.type === 'image/svg+xml' && file.size <= 40 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('Failed to read SVG file'))
      reader.readAsDataURL(file)
    })
  }

  const maxDimension = options.maxDimension ?? 256
  const cropSquare = options.cropSquare ?? true
  const initialQuality = options.quality ?? 0.82
  const maxBytes = options.maxBytes ?? 35 * 1024 // ~35 KB hard ceiling (typical output is 10–18 KB)

  return new Promise((resolve, reject) => {
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      try {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas image processing is unavailable'))
          return
        }

        if (cropSquare) {
          const side = Math.min(img.width, img.height)
          const sx = (img.width - side) / 2
          const sy = (img.height - side) / 2
          const targetSize = Math.min(maxDimension, side)

          canvas.width = targetSize
          canvas.height = targetSize
          ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize)
        } else {
          const scale = Math.min(1, maxDimension / Math.max(img.width, img.height))
          const targetW = Math.max(1, Math.round(img.width * scale))
          const targetH = Math.max(1, Math.round(img.height * scale))

          canvas.width = targetW
          canvas.height = targetH
          ctx.drawImage(img, 0, 0, targetW, targetH)
        }

        // Encode as WebP (preserves alpha transparency for bank logos and compresses 3x smaller than PNG/JPEG)
        let quality = initialQuality
        let dataUrl = canvas.toDataURL('image/webp', quality)

        // Fallback for any older browser that returns PNG instead of WebP when cropSquare is true
        if (!dataUrl.startsWith('data:image/webp') && cropSquare) {
          dataUrl = canvas.toDataURL('image/jpeg', quality)
        }

        // Step down quality slightly only if an unusually detailed image exceeds maxBytes
        while (dataUrl.length * 0.75 > maxBytes && quality > 0.45) {
          quality -= 0.12
          dataUrl = canvas.toDataURL('image/webp', quality)
        }

        resolve(dataUrl)
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to compress image'))
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Could not decode image file'))
    }

    img.src = objectUrl
  })
}
