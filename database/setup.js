const { createDatabase } = require('./models');
const { sequelize } = createDatabase();
(async () => {
  try { await sequelize.authenticate(); await sequelize.sync(); console.log('Game backlog database ready; existing records preserved.'); }
  catch (error) { console.error('Database setup failed:', error.message); process.exitCode = 1; }
  finally { await sequelize.close(); }
})();
