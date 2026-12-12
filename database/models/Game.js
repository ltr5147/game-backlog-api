module.exports = (sequelize, DataTypes) => sequelize.define('Game', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  title: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: true, len: [1, 200] } },
  developer: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: true, len: [1, 200] } },
  genre: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: true, len: [1, 100] } },
  releaseYear: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1950, max: 2100, isInt: true } }
});
