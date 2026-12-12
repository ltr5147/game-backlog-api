const express = require('express');
const { id, status, entry, check } = require('./validation');

module.exports = function backlog({ BacklogEntry, Game }, { requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);
  router.get('/', async (req, res) => {
    const where = { userId: req.user.id };
    if (req.query.status !== undefined) where.status = status(req.query.status);
    res.json(await BacklogEntry.findAll({ where, include: [Game], order: [['id','ASC']] }));
  });
  async function values(body) {
    const data = entry(body);
    check(await Game.findByPk(data.gameId), 'Choose an existing game.');
    return data;
  }
  router.post('/', async (req, res) => {
    const data = await values(req.body);
    const item = await BacklogEntry.create({ ...data, userId: req.user.id });
    res.status(201).json(item);
  });
  // Scope every lookup to the caller, even for an administrator.
  router.use('/:id', async (req, res, next) => {
    req.entry = await BacklogEntry.findOne({
      where: { id: id(req.params.id), userId: req.user.id }, include: [Game]
    });
    check(req.entry, 'Backlog entry not found.', 404);
    next();
  });
  router.get('/:id', (req, res) => res.json(req.entry));
  router.put('/:id', async (req, res) => {
    await req.entry.update(await values(req.body));
    res.json(await req.entry.reload({ include: [Game] }));
  });
  router.delete('/:id', async (req, res) => {
    await req.entry.destroy();
    res.json({ message: 'Backlog entry deleted.' });
  });
  return router;
};
