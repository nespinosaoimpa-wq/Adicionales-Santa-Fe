const { verifyFirebaseIdToken } = require('./_auth');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const authResult = await verifyFirebaseIdToken(req);
    if (!authResult.ok) {
        return res.status(authResult.status).json({ error: authResult.error });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(503).json({
            error: 'GEMINI_API_KEY_NOT_CONFIGURED',
            message: 'La clave global de Gemini AI no está configurada en el servidor.'
        });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (!Array.isArray(body.contents) || body.contents.length === 0) {
        return res.status(400).json({ error: 'Missing contents array' });
    }

    try {
        const upstream = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: body.contents,
                    systemInstruction: body.systemInstruction,
                    generationConfig: body.generationConfig
                })
            }
        );

        const data = await upstream.json().catch(() => ({}));
        return res.status(upstream.status).json(data);
    } catch (err) {
        return res.status(502).json({ error: 'Upstream Gemini error: ' + err.message });
    }
};
