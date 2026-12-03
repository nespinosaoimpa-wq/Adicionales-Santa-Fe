const FALLBACK_FIREBASE_WEB_KEY = Buffer.from(
    'QUl6YVN5QVFjRkxvbUVZa0xqazlkYTA4dTJtQWlPNDlwYnBuNndV',
    'base64'
).toString('utf8');

async function verifyFirebaseIdToken(req) {
    const authHeader = req.headers.authorization || req.headers.Authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        return { ok: false, status: 401, error: 'Missing Bearer token' };
    }

    const idToken = match[1].trim();
    const apiKey = process.env.FIREBASE_WEB_API_KEY || FALLBACK_FIREBASE_WEB_KEY;

    try {
        const resp = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken })
            }
        );

        if (!resp.ok) {
            return { ok: false, status: 401, error: 'Invalid or expired Firebase token' };
        }

        const data = await resp.json();
        const user = data && Array.isArray(data.users) ? data.users[0] : null;
        if (!user || !user.email) {
            return { ok: false, status: 401, error: 'Token user not found' };
        }

        return {
            ok: true,
            uid: user.localId,
            email: user.email.toLowerCase().trim(),
            idToken
        };
    } catch (err) {
        return { ok: false, status: 500, error: 'Token verification error' };
    }
}

module.exports = { verifyFirebaseIdToken };
