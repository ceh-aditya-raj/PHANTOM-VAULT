export async function onRequest(context) {
    const { request, env } = context;
    if (request.method !== "POST") return new Response("405", { status: 405 });

    const adminSecret = request.headers.get('X-Admin-Secret');
    if (!adminSecret || adminSecret !== env.ADMIN_SECRET) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    try {
        const { files, vaultKey, expiry } = await request.json();
        const id = crypto.randomUUID();

        if (env.VAULT_BUCKET) {
            await env.VAULT_BUCKET.put(`manifest_${id}`, JSON.stringify(files), {
                httpMetadata: { contentType: 'application/json' }
            });
        }

        const metadata = {
            id,
            vaultKey,
            fileCount: files.length,
            expiry,
            singleUse: expiry === 0,
            uploadedAt: Date.now()
        };

        if (env.VAULT_KV) {
            const kvOptions = {};
            if (expiry > 0) kvOptions.expirationTtl = expiry;
            await env.VAULT_KV.put(id, JSON.stringify(metadata), kvOptions);
        }

        return new Response(JSON.stringify({ id }), {
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500 });
    }
}
