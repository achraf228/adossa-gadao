/**
 * Réduit une image avant l'envoi à l'API.
 *
 * Les photos de téléphone font souvent 3 à 8 Mo, alors que beaucoup de serveurs PHP
 * refusent tout fichier au-delà de 2 Mo (upload_max_filesize). On redimensionne et on
 * ré-encode dans le navigateur : l'envoi passe, et les pages se chargent plus vite.
 * Si quelque chose échoue (format exotique, navigateur ancien), on renvoie le fichier d'origine.
 */

const SKIP_BELOW_BYTES = 900 * 1024
const MAX_SIDE = 2000
const COMPRESSIBLE = ['image/jpeg', 'image/png', 'image/webp']

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

function renamedFile(blob, original) {
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[blob.type] || 'jpg'
  const base = original.name.replace(/\.[^.]+$/, '') || 'image'
  return new File([blob], `${base}.${extension}`, { type: blob.type, lastModified: Date.now() })
}

export async function optimizeImage(file, { maxSide = MAX_SIDE, quality = 0.85 } = {}) {
  if (!(file instanceof File) || !COMPRESSIBLE.includes(file.type) || file.size <= SKIP_BELOW_BYTES) return file
  if (typeof createImageBitmap !== 'function') return file

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * ratio)
    const height = Math.round(bitmap.height * ratio)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()

    const blob = await toBlob(canvas, file.type, quality)
    if (!blob || blob.size >= file.size) return file
    return renamedFile(blob, file)
  } catch {
    return file
  }
}

/** Optimise tous les fichiers image d'un FormData (les autres champs et fichiers restent intacts). */
export async function optimizeFormDataImages(formData) {
  const next = new FormData()
  for (const [key, value] of formData.entries()) {
    next.append(key, value instanceof File ? await optimizeImage(value) : value)
  }
  return next
}
