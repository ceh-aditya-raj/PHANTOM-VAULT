import { encryptFile, decryptFile, pack, unpack, generateSessionId } from './crypto.js';

const state = {
    view: 'boot',
    sessionId: localStorage.getItem('phantom_session_id') || generateSessionId(),
    isUploading: false,
    isDecrypting: false
};

localStorage.setItem('phantom_session_id', state.sessionId);

const elements = {
    boot: document.getElementById('terminal-boot'),
    admin: document.getElementById('admin-view'),
    viewer: document.getElementById('viewer-view'),
    uploadForm: document.getElementById('upload-form'),
    watermark: document.getElementById('watermark'),
    showAdminBtn: document.getElementById('show-admin'),
    showAccessBtn: document.getElementById('show-access'),
    backBtns: document.querySelectorAll('.back-btn'),
    adminLog: document.getElementById('admin-log'),
    viewerLog: document.getElementById('viewer-log'),
    shareLinkContainer: document.getElementById('share-link-container'),
    shareLink: document.getElementById('share-link'),
    copyBtn: document.getElementById('copy-link'),
    decryptionProgress: document.getElementById('decryption-progress-container'),
    decryptionBar: document.getElementById('decryption-bar'),
    decryptionPercent: document.getElementById('decryption-percent'),
    fileReady: document.getElementById('file-ready'),
    downloadLink: document.getElementById('download-link')
};

function init() {
    setupWatermark();
    setupEventListeners();
    setupSecurityLocks();
    setupHiddenUplink();
    
    const hash = window.location.hash;
    if (hash && hash.length > 1) {
        setTimeout(() => switchView('viewer'), 1000);
    }
}

function setupHiddenUplink() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'true' || params.get('uplink') === 'auth') {
        switchView('admin');
        setTimeout(() => refreshVaults(), 100);
    }

    let buffer = '';
    document.addEventListener('keydown', (e) => {
        buffer += e.key.toLowerCase();
        if (buffer.endsWith('uplink')) {
            switchView('admin');
            setTimeout(() => refreshVaults(), 100);
            buffer = '';
        }
        if (buffer.length > 10) buffer = buffer.substring(1);
    });
}

function setupSecurityLocks() {
    document.addEventListener('contextmenu', e => e.preventDefault());
    
    const preview = document.getElementById('content-preview');
    if (preview) {
        preview.addEventListener('copy', e => e.preventDefault());
        preview.addEventListener('dragstart', e => e.preventDefault());
    }

    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && (['s', 'p', 'u'].includes(e.key.toLowerCase()))) {
            e.preventDefault();
        }
        if (e.key === 'F12') {
            e.preventDefault();
        }
    });
}

function setupWatermark() {
    elements.watermark.innerHTML = '';
    for (let i = 0; i < 48; i++) {
        const item = document.createElement('div');
        item.className = 'watermark-item';
        item.textContent = `ID_${state.sessionId}`;
        elements.watermark.appendChild(item);
    }
}

function setupEventListeners() {
    elements.showAccessBtn.addEventListener('click', () => {
        const id = prompt("Enter Vault ID (or use a direct link):");
        if (id) {
            window.location.hash = id;
            switchView('viewer');
        }
    });

    elements.backBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            window.location.hash = '';
            location.reload();
        });
    });

    elements.uploadForm.addEventListener('submit', handleUpload);
    
    const refreshBtn = document.getElementById('refresh-vaults');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => refreshVaults());
    }

    if (elements.copyBtn) {
        elements.copyBtn.addEventListener('click', async () => {
            const link = elements.shareLink.value;
            try {
                if (navigator.clipboard) {
                    await navigator.clipboard.writeText(link);
                } else {
                    elements.shareLink.select();
                    document.execCommand('copy');
                }
                alert("Link synchronized to neuro-link clipboard.");
            } catch (err) {
                console.error("Copy failed:", err);
            }
        });
    }
}

function switchView(target) {
    state.view = target;
    [elements.boot, elements.admin, elements.viewer].forEach(el => el.classList.add('hidden'));
    
    if (target === 'admin') {
        elements.admin.classList.remove('hidden');
    } else if (target === 'viewer') {
        elements.viewer.classList.remove('hidden');
        startDecryptionSequence();
    } else {
        elements.boot.classList.remove('hidden');
    }
}

async function handleUpload(e) {
    e.preventDefault();
    if (state.isUploading) return;

    const adminKey = document.getElementById('admin-key').value;
    const fileInput = document.getElementById('file-input');
    const files = Array.from(fileInput.files);
    const expiry = document.getElementById('expiry').value;

    if (files.length === 0 || !adminKey) return;

    state.isUploading = true;
    document.getElementById('upload-status').classList.remove('hidden');
    const log = elements.adminLog;
    log.innerHTML = '';
    
    elements.shareLinkContainer.classList.add('hidden');

    try {
        const manifests = [];
        
        const vaultKey = Array.from(crypto.getRandomValues(new Uint8Array(16)))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');

        for (const file of files) {
            addLog(log, `Encrypting: ${file.name}...`, "log-entry");
            const { ciphertext, salt, iv } = await encryptFile(file, vaultKey);
            manifests.push({
                name: file.name,
                type: file.type || 'application/octet-stream',
                size: file.size,
                data: pack(salt, iv, ciphertext)
            });
        }
        
        addLog(log, "Payloads scrambled. Synchronizing with cloud...", "log-entry");

        const response = await fetch('/api/upload', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Admin-Secret': adminKey
            },
            body: JSON.stringify({
                files: manifests,
                vaultKey: vaultKey,
                expiry: parseInt(expiry)
            })
        });

        if (!response.ok) throw new Error("Uplink failed: Check your Admin Secret.");

        const result = await response.json();
        const vaultId = result.id;
        
        addLog(log, "MISSION COMPLETE.", "log-entry success");
        
        const shareUrl = `${window.location.origin}${window.location.pathname}#${vaultId}:${vaultKey}`;
        elements.shareLink.value = shareUrl;
        elements.shareLinkContainer.classList.remove('hidden');

        refreshVaults(adminKey);

    } catch (err) {
        addLog(log, "ERROR: " + err.message, "log-entry error");
    } finally {
        state.isUploading = false;
    }
}

async function refreshVaults(adminKey) {
    const listBody = document.getElementById('management-list-body');
    if (!adminKey) {
        const adminKeyField = document.getElementById('admin-key');
        adminKey = adminKeyField ? adminKeyField.value : null;
    }
    
    if (!adminKey) return;

    listBody.innerHTML = '<tr><td colspan="4" class="text-center">Querying registry...</td></tr>';

    try {
        const response = await fetch('/api/admin/vaults', {
            headers: { 'X-Admin-Secret': adminKey }
        });

        if (!response.ok) throw new Error("Registry access denied.");

        const vaults = await response.json();
        listBody.innerHTML = '';

        if (vaults.length === 0) {
            listBody.innerHTML = '<tr><td colspan="4" class="text-center">No active vaults found.</td></tr>';
            return;
        }

        vaults.forEach(v => {
            const tr = document.createElement('tr');
            const shareUrl = `${window.location.origin}${window.location.pathname}#${v.id}:${v.vaultKey || 'N/A'}`;
            
            let remainingText = "SINGLE_USE";
            if (v.expiry > 0) {
                const elapsed = (Date.now() - v.uploadedAt) / 1000;
                const remaining = Math.max(0, v.expiry - elapsed);
                const h = Math.floor(remaining / 3600);
                const m = Math.floor((remaining % 3600) / 60);
                remainingText = `${h}h ${m}m REAMING`;
            }

            tr.innerHTML = `
                <td style="font-size: 0.65rem; word-break: break-all;">
                    ${v.id.substring(0, 8)}...
                    <button class="btn btn-secondary btn-sm" style="padding: 0.1rem 0.2rem;" onclick="window.copyVaultId('${v.id}')">ID</button>
                    <button class="btn btn-secondary btn-sm" style="padding: 0.1rem 0.2rem;" onclick="window.copyVaultId('${v.vaultKey}')">KEY</button>
                </td>
                <td>${v.fileCount || 1}</td>
                <td>${remainingText}</td>
                <td>
                    <button class="btn btn-sm" onclick="window.open('${shareUrl}', '_blank')">JOIN</button>
                    <button class="btn btn-error btn-sm" onclick="this.disabled=true; window.terminateVault('${v.id}')">DEL</button>
                </td>
            `;
            listBody.appendChild(tr);
        });
    } catch (err) {
        listBody.innerHTML = `<tr><td colspan="4" class="text-center error">ERROR: ${err.message}</td></tr>`;
    }
}

window.copyVaultId = async (id) => {
    try {
        await navigator.clipboard.writeText(id);
        alert("VAULT_ID_COPIED.");
    } catch (err) {
        const temp = document.createElement('input');
        document.body.appendChild(temp);
        temp.value = id;
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
        alert("VAULT_ID_COPIED.");
    }
};

window.terminateVault = async (id) => {
    const adminKey = document.getElementById('admin-key').value;
    if (!confirm(`Are you sure you want to terminate vault ${id}?`)) return;

    try {
        const response = await fetch(`/api/admin/vaults/${id}`, {
            method: 'DELETE',
            headers: { 'X-Admin-Secret': adminKey }
        });

        if (!response.ok) throw new Error("Termination failed.");
        alert("VAULT_TERMINATED_SUCCESSFULLY.");
        refreshVaults(adminKey);
    } catch (err) {
        alert("ERROR: " + err.message);
    }
};

let activeVaultFiles = [];
let activeVaultKey = '';

async function startDecryptionSequence() {
    const hashData = window.location.hash.substring(1);
    const [vaultId, decryptionKey] = hashData.split(':');
    activeVaultKey = decryptionKey;
    
    const log = elements.viewerLog;
    log.innerHTML = '';

    if (!vaultId || !decryptionKey) {
        addLog(log, "ERROR: Invalid fragment.", "log-entry error");
        return;
    }

    try {
        addLog(log, `Connecting to Vault [${vaultId}]...`, "log-entry");
        
        const response = await fetch(`/api/download/${vaultId}`, {
            headers: {
                'X-Session-ID': state.sessionId
            }
        });

        if (!response.ok) {
            if (response.status === 404) throw new Error("Vault expired or self-destructed.");
            throw new Error("Connection failed.");
        }

        const data = await response.json();
        activeVaultFiles = data.files;

        addLog(log, `${activeVaultFiles.length} objects detected. Extracting manifest...`, "log-entry success");
        
        const progContainer = document.createElement('div');
        progContainer.id = 'decryption-progress-container';
        progContainer.className = 'mt-4';
        progContainer.innerHTML = '<div style="height: 10px; width: 100%; border: 1px solid var(--primary-neon); position: relative;"><div id="decryption-bar" style="height: 100%; width: 0%; background: var(--primary-neon); transition: width 0.1s;"></div></div><div id="decryption-percent" class="text-center mt-4">0%</div>';
        log.after(progContainer);

        const bar = document.getElementById('decryption-bar');
        const pct = document.getElementById('decryption-percent');

        for (let i = 0; i <= 100; i += 20) {
            bar.style.width = i + '%';
            pct.textContent = i + '%';
            await new Promise(r => setTimeout(r, 60));
        }

        const tableBody = document.getElementById('file-list-body');
        tableBody.innerHTML = '';
        
        activeVaultFiles.forEach((f, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${f.name}</td>
                <td>${f.type.split('/')[0].toUpperCase()}</td>
                <td>${(f.size / 1024).toFixed(1)} KB</td>
                <td class="status-cell">ENCRYPTED</td>
            `;
            tr.addEventListener('click', () => previewFile(index, tr));
            tableBody.appendChild(tr);
        });

        progContainer.remove();
        document.getElementById('viewer-controls').classList.add('hidden');
        elements.fileReady.classList.remove('hidden');

    } catch (err) {
        addLog(log, "ERROR: " + err.message, "log-entry error");
    }
}

async function previewFile(index, rowElement) {
    const file = activeVaultFiles[index];
    const previewArea = document.getElementById('content-preview');
    
    document.querySelectorAll('.terminal-table tr').forEach(r => r.classList.remove('active'));
    rowElement.classList.add('active');
    
    previewArea.innerHTML = '<div class="text-center">Decrypting selected object...</div>';
    
    try {
        const { salt, iv, ciphertext } = unpack(file.data);
        const decryptedBuffer = await decryptFile(ciphertext, activeVaultKey, salt, iv);
        
        previewArea.innerHTML = '';
        const blob = new Blob([decryptedBuffer], { type: file.type });
        const blobUrl = URL.createObjectURL(blob);

        if (file.type.startsWith('image/')) {
            const img = document.createElement('img');
            img.src = blobUrl;
            previewArea.appendChild(img);
        } else if (file.type === 'application/pdf') {
            const iframe = document.createElement('iframe');
            iframe.src = blobUrl + '#toolbar=0';
            iframe.style.width = '100%';
            iframe.style.height = '100%';
            iframe.style.minHeight = '500px';
            iframe.style.border = 'none';
            previewArea.appendChild(iframe);
        } else if (file.type.startsWith('text/') || file.type.includes('json') || file.type.includes('javascript') || file.type.includes('xml') || file.type.includes('markdown')) {
            const text = new TextDecoder().decode(decryptedBuffer);
            const pre = document.createElement('pre');
            pre.textContent = text;
            previewArea.appendChild(pre);
        } else {
            const view = new Uint8Array(decryptedBuffer.slice(0, 1024));
            let hexContent = '';
            for (let i = 0; i < view.length; i += 16) {
                const chunk = view.slice(i, i + 16);
                const hex = Array.from(chunk).map(b => b.toString(16).padStart(2, '0')).join(' ');
                const ascii = Array.from(chunk).map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
                hexContent += `${i.toString(16).padStart(4, '0')}: ${hex.padEnd(48)} | ${ascii}\n`;
            }
            
            const pre = document.createElement('pre');
            pre.style.color = 'var(--secondary-neon)';
            pre.style.fontSize = '0.7rem';
            pre.textContent = `--- BINARY_DUMP // LIMIT: 1024_BYTES ---\n\n${hexContent}\n...[EOF]`;
            previewArea.appendChild(pre);
        }
        
        rowElement.querySelector('.status-cell').textContent = 'RESTORED';
        rowElement.querySelector('.status-cell').className = 'status-cell success';

    } catch (err) {
        previewArea.innerHTML = `<div class="log-entry error">DECRYPTION_ERROR: ${err.message}</div>`;
    }
}

function addLog(container, text, className) {
    const entry = document.createElement('div');
    entry.className = className;
    entry.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
    container.appendChild(entry);
    container.scrollTop = container.scrollHeight;
}

init();
