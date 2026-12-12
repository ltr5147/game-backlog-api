const request = require('supertest');
const bcrypt = require('bcryptjs');
const { randomBytes } = require('node:crypto');
const { createDatabase } = require('../database/models');
const { seed } = require('../database/seed');
const { createApp } = require('../server');
const secret = randomBytes(32).toString('hex');
const account = { username: 'Eli', email: 'eli@example.com', password: 'Example123!' };
const game = { title: 'Skyrim', developer: 'Bethesda Game Studios', genre: 'RPG', releaseYear: 2011 };
let db, api, admin, player, other;
function call(method, path, token) {
  const req = api[method]('/api' + path);
  return token ? req.set('Authorization', 'Bearer ' + token) : req;
}
beforeEach(async () => {
  db = createDatabase(':memory:');
  await db.sequelize.sync();
  api = request(createApp(db, { logging: false, secret, rounds: 4 }));
  async function login(username, role) {
    const email = username + '@example.com';
    await db.User.create({ username, email, role, passwordHash: await bcrypt.hash(account.password, 4) });
    const result = await call('post','/login').send({ email, password: account.password }).expect(200);
    return result.body.token;
  }
  admin = await login('manager', 'admin');
  player = await login('logan', 'player');
  other = await login('alex', 'player');
});
afterEach(async () => { jest.restoreAllMocks(); await db.sequelize.close(); });

test('registration stores only a hash and returns a usable player token', async () => {
  const { body } = await call('post','/register').send(account).expect(201);
  const user = await db.User.unscoped().findByPk(body.user.id);
  expect(await bcrypt.compare(account.password, user.passwordHash)).toBe(true);
  expect(body.user).toEqual({ id: user.id, email: account.email, username: account.username, role: 'player' });
  await call('get','/me', body.token).expect(200,body.user);
  await call('post','/register').send({ ...account, username: 'New', email: 'ELI@example.com' }).expect(409);
});
test.each([{password:'short'}, {email:'invalid'}, {username:' '}, {role:'admin'}, {password:'x'.repeat(73)}])(
  'reject invalid registration %j', async data => {
    await call('post','/register').send({ ...account, ...data }).expect(400);
  });
test('login rejects wrong credentials and logout invalidates existing tokens', async () => {
  await call('post','/login').send({email:'logan@example.com',password:'wrong'}).expect(401);
  await call('post','/login').send({email:account.email,password:'wrong'}).expect(401);
  const second = await call('post','/login').send({email:'logan@example.com',password:account.password}).expect(200);
  await call('post','/logout',player).expect(200);
  await call('get','/me',player).expect(401);
  await call('get','/me',second.body.token).expect(401);
  await call('get','/me',other).expect(200);
});
test('missing, malformed, expired, and incorrectly signed tokens fail', async () => {
  await call('get','/backlog').expect(401);
  await call('get','/backlog','bad').expect(401);
  for (const options of [{ lifetime:'-1s' },{ secret:'z'.repeat(32) }]) {
    const client = request(createApp(db,{secret,logging:false,...options}));
    const result = await client.post('/api/login').send({ email:'logan@example.com',password:account.password });
    await call('get','/me',result.body.token).expect(401);
  }
});
test('admin can manage accounts, player can edit their own profile, deleted account loses access', async () => {
  const { body } = await call('post','/users',admin).send(account).expect(201);
  const path = '/users/' + body.id;
  const list = await call('get','/users',admin).expect(200);
  expect(list.body).toContainEqual(body);
  expect(list.text).not.toMatch(/password|tokenKey/);
  await call('get',path,admin).expect(200,body);
  const login = await call('post','/login').send({email:account.email,password:account.password}).expect(200);
  const edit = { username:'Elijah', email:account.email };
  await call('put',path,login.body.token).send(edit).expect(200,{...body,...edit});
  await call('put',path,login.body.token).send({...edit,role:'admin'}).expect(400);
  await call('delete',path,admin).expect(200);
  await call('get',path,admin).expect(404);
  await call('get','/me',login.body.token).expect(401);
  await call('delete','/users/1',admin).expect(403);
});
test.each(['get /users','post /users','get /users/3','put /users/3','delete /users/3',
  'post /games','put /games/1','delete /games/1'])('permission checks for %s', async route => {
  const [method,path] = route.split(' ');
  await call(method,path).expect(401);
  await call(method,path,player).expect(403);
});
test('catalog CRUD, title search and genre filter', async () => {
  await call('post','/games',admin).send({...game, releaseYear:'2011'}).expect(400);
  const { body } = await call('post','/games',admin).send(game).expect(201);
  const path = '/games/' + body.id;
  await call('get',path).expect(200,body);
  await call('get','/games?q=sky&genre=RPG').expect(200,[body]);
  await call('get','/games?genre=Simulation').expect(200,[]);
  await call('get','/games?q=').expect(400);
  const update = await call('put',path,admin).send({...game,title:'Skyrim SE'}).expect(200);
  expect(update.body.title).toBe('Skyrim SE');
  await call('delete',path,admin).expect(200);
  await call('get',path).expect(404);
  await call('get','/games/abc').expect(400);
});
test('private backlog CRUD, defaults, joined game, filter and ownership checks', async () => {
  await db.Game.create(game);
  await call('post','/backlog',player).send({gameId:1,userId:3}).expect(400);
  const {body} = await call('post','/backlog',player).send({gameId:1}).expect(201);
  expect(body).toMatchObject({userId:2,status:'want_to_play',hoursPlayed:0});
  const path = '/backlog/' + body.id;
  await call('post','/backlog',player).send({gameId:1}).expect(409);
  await call('post','/backlog',player).send({gameId:999}).expect(400);
  for (const outsider of [other,admin]) {
    await call('get','/backlog',outsider).expect(200,[]);
    for (const method of ['get','put','delete']) await call(method,path,outsider).expect(404);
  }
  const result = await call('get',path,player).expect(200);
  expect(result.body.Game.title).toBe(game.title);
  await call('put',path,player).send({gameId:1,status:'finished',rating:9}).expect(200);
  await call('get','/backlog?status=playing',player).expect(200,[]);
  const list = await call('get','/backlog?status=finished',player).expect(200);
  expect(list.body[0].rating).toBe(9);
  await call('get','/backlog?status=bad',player).expect(400);
  await call('delete',path,player).expect(200);
  await call('get',path,player).expect(404);
});
test.each(['users/2','games/1'])('deletion of %s cascades',async path => {
  await db.Game.create(game);
  await call('post','/backlog',player).send({gameId:1}).expect(201);
  await call('delete','/'+path,admin).expect(200);
  expect(await db.BacklogEntry.count()).toBe(0);
});
test('seed is repeatable and covers all tables',async () => {
  for (let i=0; i<2; i++) await seed(db,{production:false,rounds:4});
  expect(await db.Game.count()).toBe(4);
  expect(await db.BacklogEntry.count()).toBe(5);
});
test('health, bad JSON, unknown route, oversized body and database failures',async () => {
  await api.get('/').expect(200);
  await call('get','/health').expect(200);
  await call('post','/register').set('Content-Type','application/json').send('{bad').expect(400);
  await call('post','/register').send({text:'x'.repeat(32000)}).expect(413);
  await api.get('/missing').expect(404);
  jest.spyOn(db.Game,'findAll').mockRejectedValue(new Error('private details'));
  jest.spyOn(console,'error').mockImplementation(()=>{});
  const result = await call('get','/games').expect(500);
  expect(result.text).not.toContain('private details');
});
