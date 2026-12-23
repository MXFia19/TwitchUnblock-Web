const MAX_SIDE = 1600
/** base64 characters, about 500 KB. the worker rejects bigger ones */
const MAX_LENGTH = 660_000

/** a jpeg data url, smaller until it fits. throws when the browser cannot read the image */
export async function shrinkImage(file: File) {
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  let side = MAX_SIDE
  let quality = 0.8
  let out = ''
  for (let i = 0; i < 6; i++) {
    const scale = Math.min(1, side / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    out = canvas.toDataURL('image/jpeg', quality)
    if (out.length < MAX_LENGTH) break
    side = Math.round(side * 0.8)
    quality = Math.max(0.5, quality - 0.1)
  }
  image.close()
  return out
}
