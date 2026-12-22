import { Texture, type WebGLRenderer } from 'three'

export async function decodeImageBitmap(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob, { imageOrientation: 'from-image', premultiplyAlpha: 'none' })
}

export async function textureFromImageUrl(url: string): Promise<Texture> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`preview fetch failed: ${response.status}`)
  const bitmap = await decodeImageBitmap(await response.blob())
  const texture = new Texture(bitmap)
  texture.needsUpdate = true
  texture.generateMipmaps = false
  return texture
}

export async function textureFromKtx2(url: string, renderer: WebGLRenderer): Promise<Texture> {
  const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js')
  const loader = new KTX2Loader()
  loader.setTranscoderPath('/basis/')
  loader.detectSupport(renderer)
  try {
    return await loader.loadAsync(url)
  } finally {
    loader.dispose()
  }
}

export async function loadPreviewTexture(url: string, renderer: WebGLRenderer | null): Promise<Texture> {
  if (url.endsWith('.ktx2')) {
    if (!renderer) throw new Error('KTX2 requires a WebGL renderer')
    return textureFromKtx2(url, renderer)
  }
  return textureFromImageUrl(url)
}

export async function themePreviewBitmap(primary: string, secondary: string): Promise<ImageBitmap> {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d context unavailable')
  const gradient = ctx.createLinearGradient(0, 0, 640, 360)
  gradient.addColorStop(0, primary)
  gradient.addColorStop(0.45, secondary)
  gradient.addColorStop(1, '#050608')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 640, 360)
  ctx.strokeStyle = 'rgba(244,246,250,0.35)'
  ctx.lineWidth = 2
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath()
    ctx.moveTo(40, 40 + i * 36)
    ctx.lineTo(600, 48 + i * 28)
    ctx.stroke()
  }
  return decodeImageBitmap(await canvasToBlob(canvas))
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('preview encode failed'))
    }, 'image/png')
  })
}
