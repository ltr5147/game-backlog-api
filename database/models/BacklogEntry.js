module.exports = (sequelize, DataTypes) => sequelize.define('BacklogEntry', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'want_to_play', validate: { isIn: [['want_to_play', 'playing', 'finished', 'dropped']] } },
  hoursPlayed: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0, validate: { min: 0 } },
  rating: { type: DataTypes.INTEGER, allowNull: true, validate: { min: 1, max: 10, isInt: true } },
  notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' }
}, { indexes: [{ unique: true, fields: ['userId', 'gameId'] }] });
