// Keep simultaneous WebP decodes bounded and spread texture uploads over
// frames. A chapter opened by URL starts ahead of the other close views.
const queue: (() => Promise<void>)[] = []
let active = 0

function pump() {
  while (active < 2 && queue.length) {
    active++
    void queue.shift()!().finally(() => {
      active--
      pump()
    })
  }
}

export function loadPainting(url: string, signal: AbortSignal,
  upload: (source: ImageBitmap | HTMLImageElement) => void, width?: number, priority = false) {
  async function load() {
    if (signal.aborted) return
    let bitmap: ImageBitmap | undefined
    try {
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error(response.statusText)
      const blob = await response.blob()
      if (signal.aborted) return
      try {
        bitmap = await createImageBitmap(blob, width
          ? { resizeWidth: width, resizeHeight: width * .75, resizeQuality: "high" }
          : {})
      } catch {
        // Browsers without WebP ImageBitmap support can use the same bytes.
        const image = new Image()
        image.src = URL.createObjectURL(blob)
        try {
          await image.decode()
          if (!signal.aborted) upload(image)
        } finally {
          URL.revokeObjectURL(image.src)
        }
        return
      }
      await new Promise(requestAnimationFrame)
      if (!signal.aborted) upload(bitmap)
    } catch (error) {
      if (!signal.aborted) console.warn("Could not load painting", url, error)
    } finally {
      bitmap?.close()
    }
  }
  if (priority) queue.unshift(load)
  else queue.push(load)
  pump()
}
