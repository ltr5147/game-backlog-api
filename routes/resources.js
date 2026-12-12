const express = require('express');
const isId = value => /^[1-9]\d*$/.test(String(value)) && Number.isSafeInteger(Number(value));
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
function validate(resource, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'Provide a JSON object.';
  if (resource === 'users') {
    if (!text(data.username, 100) || !text(data.email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) return 'Provide username (1–100 characters) and a valid email.';
  } else if (resource === 'games') {
    if (!text(data.title,200) || !text(data.developer,200) || !text(data.genre,100) || !Number.isInteger(data.releaseYear) || data.releaseYear < 1950 || data.releaseYear > 2100) return 'Provide title, developer, genre, and integer releaseYear (1950–2100).';
  } else {
    if (!Number.isSafeInteger(data.userId) || data.userId < 1 || !Number.isSafeInteger(data.gameId) || data.gameId < 1) return 'userId and gameId must be positive integer IDs.';
    if (data.status !== undefined && !['want_to_play','playing','finished','dropped'].includes(data.status)) return 'Invalid status: use want_to_play, playing, finished, or dropped.';
    if (data.hoursPlayed !== undefined && (typeof data.hoursPlayed !== 'number' || !Number.isFinite(data.hoursPlayed) || data.hoursPlayed < 0)) return 'hoursPlayed must be a nonnegative number.';
    if (data.rating !== undefined && data.rating !== null && (!Number.isInteger(data.rating) || data.rating < 1 || data.rating > 10)) return 'rating must be null or an integer from 1 to 10.';
    if (data.notes !== undefined && typeof data.notes !== 'string') return 'notes must be a string.';
  }
  return null;
}
function valuesFor(resource, data) {
  if (resource === 'users') return { username: data.username.trim(), email: data.email.trim().toLowerCase() };
  if (resource === 'games') return { title: data.title.trim(), developer: data.developer.trim(), genre: data.genre.trim(), releaseYear: data.releaseYear };
  return { userId: data.userId, gameId: data.gameId, status: data.status ?? 'want_to_play', hoursPlayed: data.hoursPlayed ?? 0, rating: data.rating ?? null, notes: data.notes ?? '' };
}
function createRoutes(database) {
  const router = express.Router();
  for (const [resource, Model] of [['users',database.User],['games',database.Game],['backlog',database.BacklogEntry]]) {
    const include = resource === 'backlog' ? [database.User, database.Game] : undefined;
    router.get(`/${resource}`, async (req,res) => res.json(await Model.findAll({ include, order: [['id','ASC']] })));
    router.get(`/${resource}/:id`, async (req,res) => {
      const item = isId(req.params.id) ? await Model.findByPk(req.params.id, { include }) : null;
      if (!item) return res.status(404).json({ error: 'Resource not found.' });
      res.json(item);
    });
    async function checkReferences(data) {
      if (resource !== 'backlog') return true;
      return Boolean(await database.User.findByPk(data.userId) && await database.Game.findByPk(data.gameId));
    }
    router.post(`/${resource}`, async (req,res) => {
      const error = validate(resource,req.body);
      if (error) return res.status(400).json({ error });
      if (!await checkReferences(req.body)) return res.status(400).json({ error: 'Referenced user or game does not exist.' });
      const item = await Model.create(valuesFor(resource,req.body));
      res.location(`/api/${resource}/${item.id}`).status(201).json(item);
    });
    router.put(`/${resource}/:id`, async (req,res) => {
      const item = isId(req.params.id) ? await Model.findByPk(req.params.id) : null;
      if (!item) return res.status(404).json({ error: 'Resource not found.' });
      const error = validate(resource,req.body);
      if (error) return res.status(400).json({ error });
      if (!await checkReferences(req.body)) return res.status(400).json({ error: 'Referenced user or game does not exist.' });
      res.json(await item.update(valuesFor(resource,req.body)));
    });
    router.delete(`/${resource}/:id`, async (req,res) => {
      const item = isId(req.params.id) ? await Model.findByPk(req.params.id) : null;
      if (!item) return res.status(404).json({ error: 'Resource not found.' });
      await item.destroy();
      res.json({ message: 'Resource deleted.' });
    });
  }
  return router;
}
module.exports = { createRoutes, validate };
