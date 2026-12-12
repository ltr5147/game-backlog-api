function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { apiStatus: status });
}
function fields(body, allowed) {
  check(body && typeof body === 'object' && !Array.isArray(body), 'Send a JSON object.');
  for (const key of Object.keys(body)) check(allowed.includes(key), 'Unexpected field: ' + key);
}
function text(value, key, max) {
  check(typeof value === 'string' && value.trim() && value.trim().length <= max,
    key + ' must contain 1 to ' + max + ' characters.');
  return value.trim();
}
function id(value) {
  check(/^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)), 'Use a positive integer ID.');
  return Number(value);
}
function email(value) {
  const normalized = text(value, 'email', 254).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized), 'Enter a valid email.');
  return normalized;
}
function password(value) {
  check(typeof value === 'string' && value.trim().length >= 8 && Buffer.byteLength(value) <= 72,
    'Password must be at least 8 characters and at most 72 bytes.');
  return value;
}
function account(body, creating) {
  fields(body, creating ? ['username','email','password'] : ['username','email']);
  return { username: text(body.username, 'username', 100), email: email(body.email) };
}
function game(body) {
  fields(body, ['title','developer','genre','releaseYear']);
  check(Number.isInteger(body.releaseYear) && body.releaseYear >= 1950 && body.releaseYear <= 2100,
    'releaseYear must be an integer between 1950 and 2100.');
  return { title: text(body.title,'title',200), developer: text(body.developer,'developer',200),
    genre: text(body.genre,'genre',100), releaseYear: body.releaseYear };
}
function status(value) {
  check(['want_to_play','playing','finished','dropped'].includes(value),
    'Use want_to_play, playing, finished or dropped.');
  return value;
}
function entry(body) {
  fields(body, ['gameId','status','hoursPlayed','rating','notes']);
  const { gameId, hoursPlayed = 0, rating = null, notes = '' } = body;
  check(Number.isSafeInteger(gameId) && gameId > 0, 'gameId must be a positive integer.');
  check(Number.isFinite(hoursPlayed) && hoursPlayed >= 0, 'hoursPlayed must be a nonnegative number.');
  check(rating === null || (Number.isInteger(rating) && rating >= 1 && rating <= 10), 'Rate from 1 to 10 or use null.');
  check(typeof notes === 'string' && notes.length <= 2000, 'Notes must be text up to 2000 characters.');
  return { gameId, hoursPlayed, rating, notes, status: status(body.status === undefined ? 'want_to_play' : body.status) };
}
module.exports = { check, fields, text, id, email, password, account, game, status, entry };
