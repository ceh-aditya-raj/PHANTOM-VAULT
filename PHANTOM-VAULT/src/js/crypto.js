const ITERATIONS = 100000;
const SALT_SIZE = 16;
const IV_SIZE = 12;

async function deriveKey(password, salt) {
    const cryptoObj = window.crypto || crypto;
    if (!cryptoObj.subtle) {
        throw new Error("Web Crypto API (subtle) is not available. Please ensure you are using a secure context (HTTPS or localhost).");
    }
    
    const encoder = new TextEncoder();
    const baseKey = await cryptoObj.subtle.importKey(
        "raw",
        encoder.encode(password),
        "PBKDF2",
        false,
        ["deriveKey"]
    );

    return cryptoObj.subtle.deriveKey(
        {
            name: "PBKDF2",
            salt: salt,
            iterations: ITERATIONS,
            hash: "SHA-256"
        },
        baseKey,
        { name: "AES-GCM", length: 256 },
        true,
        ["encrypt", "decrypt"]
    );
}

export async function encryptFile(file, password) {
    const cryptoObj = window.crypto || crypto;
    const salt = cryptoObj.getRandomValues(new Uint8Array(SALT_SIZE));
    const iv = cryptoObj.getRandomValues(new Uint8Array(IV_SIZE));
    const key = await deriveKey(password, salt);

    const fileBuffer = await file.arrayBuffer();
    const ciphertext = await cryptoObj.subtle.encrypt(
        { name: "AES-GCM", iv: iv },
        key,
        fileBuffer
    );

    return { ciphertext, salt, iv };
}

export async function decryptFile(ciphertext, password, salt, iv) {
    const cryptoObj = window.crypto || crypto;
    const key = await deriveKey(password, salt);
    
    return cryptoObj.subtle.decrypt(
        { name: "AES-GCM", iv: iv },
        key,
        ciphertext
    );
}

function toBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function fromBase64(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
}

export function pack(salt, iv, ciphertext) {
    const s = toBase64(salt);
    const i = toBase64(iv);
    const c = toBase64(ciphertext);
    return `${s}.${i}.${c}`;
}

export function unpack(packed) {
    const [s, i, c] = packed.split('.');
    const salt = new Uint8Array(fromBase64(s));
    const iv = new Uint8Array(fromBase64(i));
    const ciphertext = fromBase64(c);
    return { salt, iv, ciphertext };
}

export function generateSessionId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(8)))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
}
