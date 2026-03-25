export async function onRequest(context) {
    const { request, env, params } = context;
    const { id } = params;
    if (request.method !== "DELETE") return new Response("405", { status: 405 });

    const adminSecret = request.headers.get('X-Admin-Secret');
    if (!adminSecret || adminSecret !== env.ADMIN_SECRET) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    try {
        if (env.VAULT_KV) await env.VAULT_KV.delete(id);
        if (env.VAULT_BUCKET) await env.VAULT_BUCKET.delete(`manifest_${id}`);
        
        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500 });
    }
}
