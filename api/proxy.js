// api/proxy.js (Vercel CommonJS Serverless Function)
module.exports = async (req, res) => {
  const allowedOrigin = (process.env.ALLOWED_ORIGIN || '*').trim();
  const origin = req.headers.origin || '';
  const allow = allowedOrigin === '*' ? (origin || '*') : (allowedOrigin.split(',').map(s => s.trim()).includes(origin) ? origin : '');

  if (allow) {
    res.setHeader('Access-Control-Allow-Origin', allow);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Password');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (origin && !allow) return res.status(403).json({ error: 'Origin not allowed' });

  const baseUrl = (process.env.BOT_BRIDGE_URL || '').trim().replace(/\/+$/, '');
  const apiSecret = (process.env.DASHBOARD_API_SECRET || '').trim();
  if (!baseUrl) return res.status(500).json({ error: 'BOT_BRIDGE_URL not configured in Vercel' });

  const targetPath = String(req.query.path || '/health');
  if (!targetPath.startsWith('/')) return res.status(400).json({ error: 'Invalid path parameter' });

  const headers = { 'Content-Type': 'application/json' };
  if (apiSecret) headers['Authorization'] = `Bearer ${apiSecret}`;
  if (req.headers['x-admin-password']) {
    headers['X-Admin-Password'] = String(req.headers['x-admin-password']);
  }

  try {
    const fetchOpts = { method: req.method, headers };
    if (['POST', 'PATCH', 'DELETE'].includes(req.method) && req.body) {
      fetchOpts.body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    }

    const upstream = await fetch(`${baseUrl}${targetPath}`, fetchOpts);
    const text = await upstream.text();
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    return res.status(upstream.status).send(text);
  } catch (err) {
    return res.status(502).json({ error: 'Could not reach bot bridge', detail: String(err.message || err) });
  }
};
