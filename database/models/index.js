require('dotenv').config();
const path = require('node:path');
const { Sequelize, DataTypes } = require('sequelize');
function createDatabase(storage = path.resolve(__dirname, '../..', process.env.DB_NAME || 'game_backlog_v2.db')) {
  const sequelize = new Sequelize({ dialect: 'sqlite', storage, logging: false });
  const User = require('./User')(sequelize, DataTypes);
  const Game = require('./Game')(sequelize, DataTypes);
  const BacklogEntry = require('./BacklogEntry')(sequelize, DataTypes);
  User.hasMany(BacklogEntry, { foreignKey: { name: 'userId', allowNull: false }, onDelete: 'CASCADE' });
  BacklogEntry.belongsTo(User, { foreignKey: 'userId' });
  Game.hasMany(BacklogEntry, { foreignKey: { name: 'gameId', allowNull: false }, onDelete: 'CASCADE' });
  BacklogEntry.belongsTo(Game, { foreignKey: 'gameId' });
  return { sequelize, User, Game, BacklogEntry };
}
module.exports = { createDatabase };
