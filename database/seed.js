const { createDatabase } = require('./models');
async function seed(database) {
  const { sequelize, User, Game, BacklogEntry } = database;
  await sequelize.sync();
  await sequelize.transaction(async transaction => {
    const users = [];
    for (const [username, email] of [['Logan', 'logan@example.com'], ['Alex', 'alex@example.com'], ['Sam', 'sam@example.com']]) {
      const [user] = await User.findOrCreate({ where: { email }, defaults: { username }, transaction }); users.push(user);
    }
    const games = [];
    for (const values of [
      { title: 'The Elder Scrolls V: Skyrim', developer: 'Bethesda Game Studios', genre: 'RPG', releaseYear: 2011 },
      { title: 'Fallout 4', developer: 'Bethesda Game Studios', genre: 'Action RPG', releaseYear: 2015 },
      { title: 'Grand Theft Auto V', developer: 'Rockstar North', genre: 'Action-adventure', releaseYear: 2013 },
      { title: 'Stardew Valley', developer: 'ConcernedApe', genre: 'Simulation', releaseYear: 2016 }
    ]) {
      const [game] = await Game.findOrCreate({ where: { title: values.title, developer: values.developer }, defaults: values, transaction }); games.push(game);
    }
    for (const [u, g, status, hoursPlayed, rating] of [[0,0,'playing',42,9],[0,1,'want_to_play',0,null],[1,2,'finished',65,9],[1,0,'playing',15,null],[2,3,'playing',23,8]]) {
      await BacklogEntry.findOrCreate({ where: { userId: users[u].id, gameId: games[g].id }, defaults: { status, hoursPlayed, rating, notes: '' }, transaction });
    }
  });
}
if (require.main === module) {
  const database = createDatabase();
  seed(database).then(() => console.log('Sample users, games, and backlog entries ready.')).catch(error => { console.error('Seeding failed:', error.message); process.exitCode = 1; }).finally(() => database.sequelize.close());
}
module.exports = { seed };
