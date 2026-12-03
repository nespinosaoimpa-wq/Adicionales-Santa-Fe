const { verifyFirebaseIdToken } = require('./_auth');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const authResult = await verifyFirebaseIdToken(req);
    if (!authResult.ok) {
        return res.status(authResult.status).json({ valid: false, error: authResult.error });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) {
        return res.status(400).json({ valid: false, error: 'Código vacío' });
    }

    const rawCodes = process.env.ISEP_PROMO_CODES || '';
    const validCodes = rawCodes
        .split(',')
        .map(c => c.trim().toUpperCase())
        .filter(Boolean);

    if (validCodes.length === 0 || !validCodes.includes(code)) {
        return res.status(403).json({
            valid: false,
            error: 'Código inválido o expirado. Solicitá tu habilitación desde la app o por WhatsApp.'
        });
    }

    // Si hay credenciales de servicio o reglas admin, el admin aprueba o el backend registra la solicitud aprobada.
    // Por seguridad, nunca exponemos códigos ni permitimos auto-escritura en Firestore desde el cliente.
    return res.status(200).json({
        valid: true,
        email: authResult.email,
        plan: 'isep_pro',
        message: 'Código validado correctamente.'
    });
};
