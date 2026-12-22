export type Me = {
  id: number
  email: string
  role: string
  status: string
  quotaBytes: number
  usedBytes: number
}

export type PublicPage = { slug: string; title: string; summary: string; updatedAt: number; featured: boolean }
export type Applicant = { id: number; email: string; createdAt: number }
export type LivePage = { pageId: number; slug: string; title: string; featured: boolean }
export type MinePage = {
  id: number
  slug: string
  title: string
  summary: string
  live: boolean
  openStatus: string
  openBytes: number
}
export type ReviewPage = {
  pageId: number
  slug: string
  title: string
  summary: string
  scanLevel: string
  version: number
  bytes: number
  updatedAt: number
}
export type Slice<T> = { items: T[]; total: number; page: number; size: number }
export type PreviewTicket = { token: string; version: number; bytes: number; previewable: boolean; url: string }

type Envelope<T> = { code: number; message: string; data: T }

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(path, { credentials: 'include', ...init, headers })
  const body = (await response.json()) as Envelope<T>
  if (body.code !== 0) {
    throw new Error(body.message || '请求失败')
  }
  return body.data
}

export function mb(bytes: number) {
  return (bytes / (1024 * 1024)).toFixed(1)
}
