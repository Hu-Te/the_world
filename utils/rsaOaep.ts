/** 纯 JS 的 RSA-OAEP SHA-256。局域网 HTTP 页面没有 crypto.subtle，仍要能加密。 */

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

function rotr(x: number, n: number) {
  return (x >>> n) | (x << (32 - n))
}

export function sha256(data: Uint8Array) {
  const padded = new Uint8Array((((data.length + 9 + 63) >> 6) << 6))
  padded.set(data)
  padded[data.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 4, data.length * 8)

  let h0 = 0x6a09e667
  let h1 = 0xbb67ae85
  let h2 = 0x3c6ef372
  let h3 = 0xa54ff53a
  let h4 = 0x510e527f
  let h5 = 0x9b05688c
  let h6 = 0x1f83d9ab
  let h7 = 0x5be0cd19

  for (let offset = 0; offset < padded.length; offset += 64) {
    const w = new Uint32Array(64)
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let a = h0
    let b = h1
    let c = h2
    let d = h3
    let e = h4
    let f = h5
    let g = h6
    let h = h7
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (h + s1 + ch + K[i] + w[i]) >>> 0
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (s0 + maj) >>> 0
      h = g
      g = f
      f = e
      e = (d + t1) >>> 0
      d = c
      c = b
      b = a
      a = (t1 + t2) >>> 0
    }
    h0 = (h0 + a) >>> 0
    h1 = (h1 + b) >>> 0
    h2 = (h2 + c) >>> 0
    h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0
    h5 = (h5 + f) >>> 0
    h6 = (h6 + g) >>> 0
    h7 = (h7 + h) >>> 0
  }

  const out = new Uint8Array(32)
  const digest = new DataView(out.buffer)
  ;[h0, h1, h2, h3, h4, h5, h6, h7].forEach((word, index) => digest.setUint32(index * 4, word))
  return out
}

function mgf1(seed: Uint8Array, length: number) {
  const out = new Uint8Array(length)
  const block = new Uint8Array(seed.length + 4)
  block.set(seed)
  const counter = new DataView(block.buffer, seed.length, 4)
  let offset = 0
  for (let i = 0; offset < length; i++) {
    counter.setUint32(0, i)
    const hash = sha256(block)
    const take = Math.min(hash.length, length - offset)
    out.set(hash.subarray(0, take), offset)
    offset += take
  }
  return out
}

function xorInto(target: Uint8Array, mask: Uint8Array) {
  for (let i = 0; i < target.length; i++) target[i] ^= mask[i]
}

function readLength(bytes: Uint8Array, offset: number) {
  let length = bytes[offset]
  let next = offset + 1
  if (length >= 0x80) {
    const count = length & 0x7f
    length = 0
    for (let i = 0; i < count; i++) length = (length << 8) | bytes[next++]
  }
  return { length, next }
}

function readDer(bytes: Uint8Array, offset: number) {
  const tag = bytes[offset]
  const sized = readLength(bytes, offset + 1)
  return { tag, start: sized.next, end: sized.next + sized.length }
}

function bigintAt(bytes: Uint8Array, start: number, end: number) {
  let value = 0n
  for (let i = start; i < end; i++) value = (value << 8n) | BigInt(bytes[i])
  return value
}

function modPow(base: bigint, exponent: bigint, modulus: bigint) {
  let result = 1n
  let value = base % modulus
  let exp = exponent
  while (exp > 0n) {
    if (exp & 1n) result = (result * value) % modulus
    exp >>= 1n
    value = (value * value) % modulus
  }
  return result
}

function i2osp(value: bigint, length: number) {
  const out = new Uint8Array(length)
  let rest = value
  for (let i = length - 1; i >= 0; i--) {
    out[i] = Number(rest & 0xffn)
    rest >>= 8n
  }
  return out
}

/** SPKI 公钥加密。返回原始密文字节。 */
export function encryptSpki(publicKeyB64: string, message: Uint8Array) {
  const bytes = Uint8Array.from(atob(publicKeyB64), (char) => char.charCodeAt(0))
  const outer = readDer(bytes, 0)
  let cursor = outer.start
  cursor = readDer(bytes, cursor).end
  const bit = readDer(bytes, cursor)
  const inner = readDer(bytes, bit.start + 1)
  const modulusNode = readDer(bytes, inner.start)
  const exponentNode = readDer(bytes, modulusNode.end)
  const modulus = bigintAt(bytes, modulusNode.start, modulusNode.end)
  const exponent = bigintAt(bytes, exponentNode.start, exponentNode.end)
  const keyBytes = (modulus.toString(16).length + 1) >> 1
  const hashLength = 32
  if (message.length > keyBytes - 2 * hashLength - 2) {
    throw new Error('密码过长')
  }

  const data = new Uint8Array(keyBytes - hashLength - 1)
  data.set(sha256(new Uint8Array()))
  data[data.length - message.length - 1] = 0x01
  data.set(message, data.length - message.length)

  const seed = new Uint8Array(hashLength)
  crypto.getRandomValues(seed)
  xorInto(data, mgf1(seed, data.length))
  xorInto(seed, mgf1(data, hashLength))

  const encoded = new Uint8Array(keyBytes)
  encoded.set(seed, 1)
  encoded.set(data, 1 + hashLength)
  const cipher = modPow(bigintAt(encoded, 0, encoded.length), exponent, modulus)
  return i2osp(cipher, keyBytes)
}
