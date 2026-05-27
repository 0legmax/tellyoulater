import { Buffer } from 'buffer'

const MAX_DIMENSION = 800
const JPEG_QUALITY = 0.6
// ~60 KB after base64 → ~80 KB in URL, safe for most browsers
const MAX_COMPRESSED_BYTES = 60_000

/**
 * Compresses an image file to a small JPEG suitable for URL embedding.
 * Returns a Buffer containing the compressed JPEG bytes.
 * Throws if the result is still too large after compression.
 */
export async function compressImage(file: File): Promise<Buffer> {
  const imageBitmap = await createImageBitmap(file)

  // Calculate scaled dimensions preserving aspect ratio
  let { width, height } = imageBitmap
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / Math.max(width, height)
    width = Math.round(width * scale)
    height = Math.round(height * scale)
  }

  // Draw onto an OffscreenCanvas (works in web workers too)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(imageBitmap, 0, 0, width, height)
  imageBitmap.close()

  // Try progressively lower quality until it fits
  let quality = JPEG_QUALITY
  let blob: Blob | null = null

  while (quality >= 0.1) {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    )
    if (blob && blob.size <= MAX_COMPRESSED_BYTES) break
    quality -= 0.1
  }

  if (!blob || blob.size > MAX_COMPRESSED_BYTES) {
    throw new Error(`Image too large even after compression (${blob ? Math.round(blob.size / 1024) : '?'} KB). Try a smaller image.`)
  }

  const arrayBuffer = await blob.arrayBuffer()
  return Buffer.from(arrayBuffer)
}
