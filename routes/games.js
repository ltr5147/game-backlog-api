const express = require('express');
const { Op } = require('sequelize');
const { requireAdmin } = require('../middleware/auth');
const { id, text, check, game } = require('./validation');

module.exports = function games({ Game }, { requireAuth }) {
  const router = express.Router();
  router.get('/', async (req, res) => {
    const where = {};
    if (req.query.q !== undefined) {
      const query = text(req.query.q, 'q', 200);
      check(!/[%_]/.test(query), 'Search with plain text without % or _.');
      where.title = { [Op.like]: '%' + query + '%' };
    }
    if (req.query.genre !== undefined) where.genre = text(req.query.genre, 'genre', 100);
    res.json(await Game.findAll({ where, order: [['id','ASC']] }));
  });
  async function findGame(req, res, next) {
    req.game = await Game.findByPk(id(req.params.id));
    check(req.game, 'Game not found.', 404);
    next();
  }
  router.get('/:id', findGame, (req, res) => res.json(req.game));
  router.use(requireAuth, requireAdmin);
  router.post('/', async (req, res) => res.status(201).json(await Game.create(game(req.body))));
  router.put('/:id', findGame, async (req, res) => res.json(await req.game.update(game(req.body))));
  router.delete('/:id', findGame, async (req, res) => {
    await req.game.destroy();
    res.json({ message: 'Game deleted.' });
  });
  return router;
};
