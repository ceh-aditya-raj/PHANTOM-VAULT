# PHANTOM VAULT
### Virtual Stealth Storage // Zero Knowledge // Client-Side Encryption

![Phantom Vault Logo](PHANTOM-VAULT/logo.png)

> **"What the eyes cannot see, the server cannot leak."**

PHANTOM VAULT is a high-security, ephemeral file storage platform designed with a **Zero-Knowledge Architecture**. By leveraging advanced browser-based cryptography, it ensures that your sensitive data is encrypted before it ever leaves your machine.

---

## ⚡ Core Philosophy

- **Zero Knowledge**: The server architecture is blind to your data and your keys.
- **Client-Side Sovereignty**: Encryption and decryption happen exclusively in your browser.
- **Ephemeral Existence**: Payloads are designed to self-destruct after their mission is complete.
- **Stealth Access**: No user accounts. No logs of your identity. Only the fragment remains.

---

## 🛠️ Key Features

- **AES-GCM 256-bit Encryption**: Military-grade encryption powered by the Web Crypto API.
- **PBKDF2 Key Derivation**: Securely derives encryption keys from your vault secrets using 100,000 iterations.
- **Multi-Payload Manifests**: Batch multiple files into a single secure uplink.
- **Self-Destruct Protocols**: Choose from 1 hour, 24 hours, 7 days, or **Single-Use** (burn after reading).
- **Interactive Terminal UI**: A cyberpunk-themed interface with real-time decryption logs and glitch aesthetics.
- **Neuro-link Clipboard**: One-click synchronization of secure dead-drop links.
- **Binary Intelligence**: Built-in hex-dump viewer for non-standard file types.

---

## 🧩 Tech Stack

### Frontend
- **HTML5/CSS3**: Custom property-driven design system with JetBrains Mono typography.
- **Vanilla JavaScript**: Modern ES Modules without heavy framework overhead.
- **Web Crypto API**: Native browser security for cryptographic operations.

### Backend Infrastructure
- **Edge Computing**: Using Render for high-performance, low-latency API handling.
- **KV Storage**: Using Render for metadata management.
- **R2 Storage**: Using Render for object storage for encrypted manifests.

---

## 📂 Project Structure

```text
PHANTOM-VAULT/
├── functions/              # Render (API endpoints)
│   └── api/
│       ├── admin/          # Vault management & deletion
│       ├── upload.js       # Payload uplink handler
│       └── download/       # Secure retrieval handler
├── src/
│   └── js/
│       ├── app.js          # UI orchestration & state management
│       └── crypto.js       # Cryptographic engine (AES-GCM, PBKDF2)
├── index.html              # Main terminal interface
├── style.css               # Cyberpunk design system
├── serve.py                # Local environment simulator
└── README.md               # You are here
```

---

## 🚀 Local Simulation

To run the PHANTOM VAULT simulator locally for development or testing:

1. Ensure you have **Python 3.x** installed.
2. Launch the uplink simulator:
   ```bash
   python serve.py
   ```
3. Access the terminal at: `http://localhost:8000`

> [!NOTE]
> The local simulator mimics the Render environment including local memory and files.

---

## 🔐 Security Architecture

1. **Entropy Generation**: A random 16-byte `vaultKey` is generated in the browser.
2. **Key Derivation**: The `vaultKey` is processed through PBKDF2 with a unique salt to generate a 256-bit AES-GCM key.
3. **Encryption**: Each file is encrypted with its own Initialization Vector (IV).
4. **Packing**: Salt, IV, and Ciphertext are packed into a `.dot` separated Base64 manifest.
5. **Uplink**: Only the encrypted manifest is sent to the infrastructure. The `vaultKey` is **never** sent to the server.
6. **Access**: The `vaultKey` is appended to the URL as a fragment identifier (`#`), which is never sent to the server by the browser.

---

**PHANTOM_VAULT_V1.0 // SECURE_UPLINK_STABLE**
