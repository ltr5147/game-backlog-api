const bcrypt = require('bcryptjs');
const { createDatabase } = require('./models');

const catalog = [
  ['The Elder Scrolls V: Skyrim', 'Bethesda Game Studios', 'RPG', 2011],
  ['Fallout 4', 'Bethesda Game Studios', 'Action RPG', 2015],
  ['Grand Theft Auto V', 'Rockstar North', 'Action-adventure', 2013],
  ['Stardew Valley', 'ConcernedApe', 'Simulation', 2016]
];

async function seed(db, { production = process.env.NODE_ENV === 'production', rounds = 12 } = {}) {
  const { sequelize, Game, User, BacklogEntry } = db;
  await sequelize.sync();
  const adminPassword = process.env.ADMIN_PASSWORD || (!production && 'LocalAdmin123!');
  if (!adminPassword || Buffer.byteLength(adminPassword) > 72 || adminPassword.length < 12) {
    throw new Error('Set a strong ADMIN_PASSWORD with 12 or more characters and at most 72 bytes.');
  }
  await sequelize.transaction(async transaction => {
    const games = [];
    for (const [title, developer, genre, releaseYear] of catalog) {
      const [game] = await Game.findOrCreate({
        where: { title, developer }, defaults: { genre, releaseYear }, transaction
      });
      games.push(game);
    }
    async function account(username, email, role, password) {
      const existing = await User.findOne({ where: { email }, transaction });
      if (existing) return existing;
      const passwordHash = await bcrypt.hash(password, rounds);
      return User.create({ username, email, role, passwordHash }, { transaction });
    }
    await account('CatalogAdmin', 'admin@example.com', 'admin', adminPassword);
    if (production) return;
    const players = [];
    for (const name of ['Logan', 'Alex', 'Sam']) {
      players.push(await account(name, name.toLowerCase() + '@example.com', 'player', 'LocalPlayer123!'));
    }
    const entries = [[0,0,'playing',42,9],[0,1,'want_to_play',0,null],[1,2,'finished',65,9],
      [1,0,'playing',15,null],[2,3,'playing',23,8]];
    for (const [player, game, status, hoursPlayed, rating] of entries) {
      await BacklogEntry.findOrCreate({
        where: { userId: players[player].id, gameId: games[game].id },
        defaults: { status, hoursPlayed, rating }, transaction
      });
    }
  });
}
if (require.main === module) {
  const db = createDatabase();
  seed(db).then(() => console.log('Catalog and accounts ready.'))
    .catch(error => { console.error('Seed failed:', error.message); process.exitCode = 1; })
    .finally(() => db.sequelize.close());
}
module.exports = { seed };
