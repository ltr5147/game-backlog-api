const jwt = require('jsonwebtoken');

function profile({ id, username, email, role }) {
  return { id, username, email, role };
}

function authentication({ User }, secret, lifetime) {
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET needs at least 32 bytes.');
  const options = { issuer: 'game-backlog-api', audience: 'game-backlog' };

  function issue(user) {
    return jwt.sign({ ...profile(user), key: user.tokenKey }, secret, {
      ...options, algorithm: 'HS256', expiresIn: lifetime
    });
  }

  async function requireAuth(req, res, next) {
    const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '')?.[1];
    const deny = () => res.status(401).json({ error: 'Please log in with a valid bearer token.' });
    if (!token) return deny();
    let claims;
    try {
      claims = jwt.verify(token, secret, { ...options, algorithms: ['HS256'] });
    } catch {
      return deny();
    }
    const user = await User.findByPk(claims.id, { attributes: ['id','username','email','role','tokenKey'] });
    if (!user || user.tokenKey !== claims.key) return deny();
    req.user = profile(user);
    next();
  }
  return { issue, requireAuth };
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  next();
}
module.exports = { authentication, requireAdmin, profile };
