module.exports = (sequelize, DataTypes) => sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  username: { type: DataTypes.STRING, allowNull: false, unique: true, validate: { notEmpty: true, len: [1, 100] } },
  email: { type: DataTypes.STRING, allowNull: false, unique: true, validate: { isEmail: true, len: [3, 254] } },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'player', validate: { isIn: [['player', 'admin']] } },
  tokenKey: { type: DataTypes.UUID, allowNull: false, defaultValue: DataTypes.UUIDV4 }
}, {
  defaultScope: { attributes: { exclude: ['passwordHash', 'tokenKey'] } }
});
