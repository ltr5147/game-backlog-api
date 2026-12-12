module.exports = function errorHandler(error, req, res, next) {
  if (error.apiStatus) return res.status(error.apiStatus).json({ error: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body must be valid JSON.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large.' });
  if (error.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ error: 'Username/email already exists, or that game is already in this user’s backlog.' });
  if (error.name === 'SequelizeValidationError') return res.status(400).json({ error: 'Invalid data.', details: error.errors.map(item => item.message) });
  if (error.name === 'SequelizeForeignKeyConstraintError') return res.status(400).json({ error: 'Referenced user or game does not exist.' });
  console.error('Request failed:', error.name);
  res.status(500).json({ error: 'Unable to complete the request. Please try again.' });
};
