require('dotenv').config();
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { createDatabase } = require('./database/models');
const { authentication } = require('./middleware/auth');
const { seed } = require('./database/seed');

function createApp(db, options = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.RENDER === 'true') app.set('trust proxy', 1);
  if (options.logging !== false) app.use(require('./middleware/logger'));
  app.use(express.json({ limit: '30kb' }));
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  const auth = authentication(db, options.secret || process.env.JWT_SECRET,
    options.lifetime || process.env.JWT_EXPIRES_IN || '24h');
  const limit = rateLimit({ windowMs: 60000, limit: 20, standardHeaders: true,
    legacyHeaders: false, message: { error: 'Too many attempts. Try again in a minute.' } });
  app.get('/', (req, res) => res.json({
    name: 'Game Backlog API', version: '2.0.0', status: 'running',
    games: '/api/games', health: '/api/health',
    documentation: 'https://github.com/ltr5147/game-backlog-api#readme'
  }));
  app.get('/api/health', async (req, res) => {
    await db.sequelize.authenticate();
    res.json({ status: 'ok', database: 'connected' });
  });
  app.use('/api', require('./routes/users')(db, auth, limit, options.rounds || 12));
  app.use('/api/games', require('./routes/games')(db, auth));
  app.use('/api/backlog', require('./routes/backlog')(db, auth));
  app.use((req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
  app.use(require('./middleware/errorHandler'));
  return app;
}
if (require.main === module) {
  const db = createDatabase();
  (async () => {
    try {
      const app = createApp(db);
      await db.sequelize.authenticate();
      await db.sequelize.sync();
      if (process.env.NODE_ENV === 'production' && !(await db.User.count())) await seed(db);
      const port = process.env.PORT || 3000;
      const server = app.listen(port, '0.0.0.0', () => console.log('Game Backlog API listening on port ' + port));
      for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => {
        server.close(async () => { await db.sequelize.close(); process.exit(0); });
      });
    } catch (error) {
      console.error('Unable to start API:', error.message);
      await db.sequelize.close();
      process.exitCode = 1;
    }
  })();
}
module.exports = { createApp };
