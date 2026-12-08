/**
 * Client-side AES-GCM encryption helpers using Web Crypto API.
 * API keys are encrypted in the browser before being stored in Firestore.
 */

const CF_PEPPER = 'cf-kv-salt-2024-x9z'; // Public pepper to increase derivation cost

async function deriveKey(uid) {
  const enc = new TextEncoder();
  const raw = await crypto.subtle.importKey(
    'raw',
    enc.encode(uid + CF_PEPPER),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode(uid), iterations: 100000, hash: 'SHA-256' },
    raw,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt plaintext string with an AES-GCM key derived from the user's UID.
 * @param {string} uid
 * @param {string} plaintext
 * @returns {Promise<string>} Base64-encoded IV + ciphertext
 */
export async function encryptText(uid, plaintext) {
  const key = await deriveKey(uid);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plaintext)
  );

  const combined = new Uint8Array(iv.byteLength + ct.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ct), iv.byteLength);
  return btoa(String.fromCharCode(...combined));
}

/**
 * Decrypt base64-encoded IV + ciphertext using the user's UID.
 * @param {string} uid
 * @param {string} b64
 * @returns {Promise<string>}
 */
export async function decryptText(uid, b64) {
  const key = await deriveKey(uid);
  const data = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const iv = data.slice(0, 12);
  const ct = data.slice(12);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(pt);
}
