export async function onRequest(context) {
    const { request, env } = context;
    if (request.method !== "GET") return new Response("405", { status: 405 });

    const adminSecret = request.headers.get('X-Admin-Secret');
    if (!adminSecret || adminSecret !== env.ADMIN_SECRET) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    try {
        if (!env.VAULT_KV) return new Response("KV missing", { status: 500 });

        const list = await env.VAULT_KV.list();
        const vaults = [];

        for (const key of list.keys) {
            if (key.name.length === 36 && !key.name.startsWith('log_')) {
                const metadataStr = await env.VAULT_KV.get(key.name);
                if (metadataStr) {
                    vaults.push(JSON.parse(metadataStr));
                }
            }
        }

        return new Response(JSON.stringify(vaults), {
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500 });
    }
}
