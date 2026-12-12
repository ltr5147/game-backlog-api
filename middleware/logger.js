module.exports = function logger(req, res, next) {
  const started = Date.now();
  res.on('finish', () => console.log(`${new Date().toISOString()} ${req.method} ${req.path} ${res.statusCode} ${Date.now() - started}ms`));
  next();
};
