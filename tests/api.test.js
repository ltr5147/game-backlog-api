const request = require('supertest');
const { createDatabase } = require('../database/models');
const { createApp } = require('../server');
const { validate } = require('../routes/resources');
const { seed } = require('../database/seed');
let db, app;
beforeEach(async () => { db = createDatabase(':memory:'); await db.sequelize.sync(); app = createApp(db,{ logging:false }); });
afterEach(async () => { await db.sequelize.close(); });
const user = { username:'Logan',email:'logan@example.com' };
const game = { title:'Skyrim',developer:'Bethesda Game Studios',genre:'RPG',releaseYear:2011 };
for (const resource of ['users','games','backlog']) {
 test(`${resource}: complete CRUD and missing records`, async () => {
  let data = resource === 'users' ? user : game;
  if(resource === 'backlog') {
   const u = await db.User.create(user); const g = await db.Game.create(game);
   data = { userId:u.id,gameId:g.id,status:'playing',hoursPlayed:12,rating:9,notes:'Explore the map' };
  }
  const created = await request(app).post(`/api/${resource}`).send(data).expect(201);
  expect(created.body.id).toBeGreaterThan(0);
  const id=created.body.id;
  const list=await request(app).get(`/api/${resource}`).expect(200);
  expect(list.body).toHaveLength(1);
  await request(app).get(`/api/${resource}/${id}`).expect(200);
  const update=resource==='users'?{...data,username:'Updated'}:resource==='games'?{...data,title:'Updated'}:{...data,status:'finished'};
  const updated=await request(app).put(`/api/${resource}/${id}`).send(update).expect(200);
  expect(updated.body[resource==='users'?'username':resource==='games'?'title':'status']).toBe(resource==='backlog'?'finished':'Updated');
  await request(app).delete(`/api/${resource}/${id}`).expect(200);
  for(const method of ['get','put','delete']) await request(app)[method](`/api/${resource}/${id}`).send(data).expect(404);
 });
 test(`${resource}: missing fields and invalid IDs`,async()=>{
  await request(app).post(`/api/${resource}`).send({}).expect(400);
  await request(app).get(`/api/${resource}/abc`).expect(404);
 });
}
test('unique users, duplicate backlog entries, and invalid foreign keys',async()=>{
 const u=await db.User.create(user);const g=await db.Game.create(game);
 await request(app).post('/api/users').send(user).expect(409);
 const data={userId:u.id,gameId:g.id};
 await request(app).post('/api/backlog').send(data).expect(201);
 await request(app).post('/api/backlog').send(data).expect(409);
 await request(app).post('/api/backlog').send({...data,gameId:999}).expect(400);
 await expect(db.BacklogEntry.create({userId:999,gameId:g.id})).rejects.toThrow();
});
test.each([{status:'invalid'},{hoursPlayed:-1},{hoursPlayed:'10'},{rating:11},{rating:2.5},{notes:5}])('invalid backlog values %j',async fields=>{
 await request(app).post('/api/backlog').send({userId:1,gameId:1,...fields}).expect(400);
});
test('invalid game types and email are rejected',async()=>{
 await request(app).post('/api/games').send({...game,releaseYear:'2011'}).expect(400);
 await request(app).post('/api/users').send({...user,email:'invalid'}).expect(400);
});
test.each(['users','games'])('deleting %s cascades to entries',async resource=>{
 const u=await db.User.create(user);const g=await db.Game.create(game);
 await db.BacklogEntry.create({userId:u.id,gameId:g.id});
 await request(app).delete(`/api/${resource}/${resource==='users'?u.id:g.id}`).expect(200);
 expect(await db.BacklogEntry.count()).toBe(0);
});
test('seed is repeatable and covers all tables',async()=>{
 await seed(db);await seed(db);
 expect(await db.User.count()).toBe(3);expect(await db.Game.count()).toBe(4);expect(await db.BacklogEntry.count()).toBe(5);
});
test('malformed JSON, unknown routes, and database errors',async()=>{
 await request(app).post('/api/users').set('Content-Type','application/json').send('{bad').expect(400);
 await request(app).get('/missing').expect(404);
 const spy=jest.spyOn(db.User,'findAll').mockRejectedValue(new Error('test database failure'));
 const log=jest.spyOn(console,'error').mockImplementation(()=>{});
 const result=await request(app).get('/api/users').expect(500);
 expect(result.body.error).toContain('Unable');spy.mockRestore();log.mockRestore();
});
test('validation helper handles empty JSON and valid defaults',()=>{
 expect(validate('users',null)).toBeTruthy();expect(validate('games',game)).toBeNull();expect(validate('backlog',{userId:1,gameId:1})).toBeNull();
});
