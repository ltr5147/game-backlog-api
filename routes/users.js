const express = require('express');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('node:crypto');
const { profile, requireAdmin } = require('../middleware/auth');
const { check, account, fields, email, password, id } = require('./validation');

module.exports = function users({ User }, { issue, requireAuth }, limit, rounds) {
  const router = express.Router();
  async function create(body) {
    const data = account(body, true);
    const passwordHash = await bcrypt.hash(password(body.password), rounds);
    return User.create({ ...data, passwordHash, role: 'player' });
  }

  router.post('/register', limit, async (req, res) => {
    const user = await create(req.body);
    res.status(201).json({ user: profile(user), token: issue(user) });
  });
  router.post('/login', limit, async (req, res) => {
    fields(req.body, ['email', 'password']);
    const address = email(req.body.email);
    const pass = req.body.password;
    check(typeof pass === 'string' && pass.length && Buffer.byteLength(pass) <= 72, 'Provide a password up to 72 bytes.');
    const user = await User.unscoped().findOne({ where: { email: address } });
    check(user && await bcrypt.compare(pass, user.passwordHash), 'Incorrect email or password.', 401);
    res.json({ user: profile(user), token: issue(user) });
  });
  router.post('/logout', requireAuth, async (req, res) => {
    await User.update({ tokenKey: randomUUID() }, { where: { id: req.user.id } });
    res.json({ message: 'Logged out on all devices.' });
  });
  router.get('/me', requireAuth, (req, res) => res.json(req.user));

  router.use('/users', requireAuth);
  router.get('/users', requireAdmin, async (req, res) => {
    const users = await User.findAll({ order: [['id','ASC']] });
    res.json(users.map(profile));
  });
  router.post('/users', requireAdmin, async (req, res) => {
    res.status(201).json(profile(await create(req.body)));
  });
  router.use('/users/:id', async (req, res, next) => {
    const userId = id(req.params.id);
    check(req.user.role === 'admin' || userId === req.user.id, 'Only your own profile is accessible.', 403);
    req.account = await User.findByPk(userId);
    check(req.account, 'User not found.', 404);
    next();
  });
  router.get('/users/:id', (req, res) => res.json(profile(req.account)));
  router.put('/users/:id', async (req, res) => {
    res.json(profile(await req.account.update(account(req.body, false))));
  });
  router.delete('/users/:id', async (req, res) => {
    check(req.account.role !== 'admin', 'The catalog admin account is protected.', 403);
    await req.account.destroy();
    res.json({ message: 'User deleted.' });
  });
  return router;
};
