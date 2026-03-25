export async function onRequest(context) {
    const { env, params, request } = context;
    const { id } = params;
    const sessionId = request.headers.get('X-Session-ID') || "UNKNOWN";

    try {
        if (!env.VAULT_KV) throw new Error("KV context missing");
        
        const metadataStr = await env.VAULT_KV.get(id);
        if (!metadataStr) return new Response("Not Found", { status: 404 });

        const metadata = JSON.parse(metadataStr);

        if (env.VAULT_KV && metadata.singleUse) {
            await env.VAULT_KV.delete(id);
        }

        if (env.VAULT_BUCKET) {
            const manifest = await env.VAULT_BUCKET.get(`manifest_${id}`);
            if (!manifest) return new Response("Manifest Missing", { status: 404 });

            if (metadata.singleUse) {
                await env.VAULT_BUCKET.delete(`manifest_${id}`);
            }

            return new Response(await manifest.json(), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response("Storage error", { status: 500 });

    } catch (err) {
        return new Response(err.message, { status: 500 });
    }
}
