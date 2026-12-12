require('dotenv').config();
const express = require('express');
const { createDatabase } = require('./database/models');
const { createRoutes } = require('./routes/resources');
function createApp(database, options = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (options.logging !== false) app.use(require('./middleware/logger'));
  app.use(express.json({ limit: '30kb' }));
  app.get('/', (req,res) => res.json({ name: 'Game Backlog MVP', resources: ['/api/users','/api/games','/api/backlog'], authentication: 'Not implemented in MVP' }));
  app.use('/api', createRoutes(database));
  app.use((req,res) => res.status(404).json({ error: 'Endpoint not found.' }));
  app.use(require('./middleware/errorHandler'));
  return app;
}
if (require.main === module) {
  const database = createDatabase();
  (async () => {
    try {
      await database.sequelize.authenticate(); await database.sequelize.sync();
      const server = createApp(database).listen(process.env.PORT || 3000, () => console.log(`Game Backlog API running on port ${process.env.PORT || 3000}`));
      for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => server.close(async () => { await database.sequelize.close(); process.exit(0); }));
    } catch (error) { console.error('Unable to start API:', error.message); await database.sequelize.close(); process.exitCode = 1; }
  })();
}
module.exports = { createApp };
