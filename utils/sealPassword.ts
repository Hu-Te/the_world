import { encryptSpki } from './rsaOaep'

/** 用服务端公钥做 RSA-OAEP。局域网 HTTP 没有 crypto.subtle，走纯 JS。 */
export async function sealPassword(password: string) {
  const encoded = new TextEncoder().encode(password)
  if (encoded.byteLength > 190) {
    throw new Error('密码过长')
  }
  const response = await fetch('/api/auth/public-key')
  const payload = (await response.json()) as { code: number; message: string; data: { publicKey: string } }
  if (payload.code !== 0 || !payload.data?.publicKey) {
    throw new Error(payload.message || '无法加密密码')
  }
  const subtle = globalThis.crypto?.subtle
  if (subtle) {
    const raw = Uint8Array.from(atob(payload.data.publicKey), (char) => char.charCodeAt(0))
    const key = await subtle.importKey('spki', raw, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt'])
    const cipher = new Uint8Array(await subtle.encrypt({ name: 'RSA-OAEP' }, key, encoded))
    return encodeBase64(cipher)
  }
  return encodeBase64(encryptSpki(payload.data.publicKey, encoded))
}

function encodeBase64(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}
