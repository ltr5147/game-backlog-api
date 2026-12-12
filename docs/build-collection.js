// Capture real response examples from a temporary database. Never publish live credentials.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { STATUS_CODES } = require('node:http');
const request = require('supertest');
const { createDatabase } = require('../database/models');
const { createApp } = require('../server');
const { seed } = require('../database/seed');

const collection = {
  info: {
    name: 'Game Backlog API | Final',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    description: 'Run all folders in order against a seeded local server. The first request generates a unique player. Login saves bearer tokens for later requests. For Render, override baseUrl and adminPassword in a private environment. Never share live credentials. Only admins manage the catalog and user directory. Backlogs always belong to the caller. The final requests remove the temporary records and sign out.'
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000' },
    { key: 'adminPassword', value: 'LocalAdmin123!' }
  ],
  item: []
};
const values = { runId:'sample', adminPassword:'LocalAdmin123!' };
const substitute = input => input.replace(/{{(\w+)}}/g, (_, key) => values[key]);
const script = (listen,exec) => ({listen,script:{type:'text/javascript',exec}});
const db = createDatabase(':memory:');
const api = request(createApp(db,{ logging:false,secret:randomBytes(32).toString('hex'),rounds:4 }));
let folder;
function section(name,description) {
  folder = {name,description,item:[]};
  collection.item.push(folder);
}
async function add(name, method, url, description, code=200, token, data, save={}) {
  const [pathname,query] = url.split('?');
  const spec = {
    method, description, header: [],
    url: {raw:'{{baseUrl}}'+url,host:['{{baseUrl}}'],path:pathname.split('/').slice(1)}
  };
  if(query) spec.url.query = [...new URLSearchParams(query)].map(([key,value])=>({key,value}));
  const call = api[method.toLowerCase()](substitute(url));
  if(token) {
    spec.header.push({key:'Authorization',value:'Bearer {{'+token+'}}'});
    call.set('Authorization','Bearer '+values[token]);
  }
  if(data) {
    const raw = JSON.stringify(data,null,2).replace('"{{gameId}}"','{{gameId}}');
    spec.header.push({key:'Content-Type',value:'application/json'});
    spec.body = {mode:'raw',raw,options:{raw:{language:'json'}}};
    call.send(JSON.parse(substitute(raw)));
  }
  const response = await call.expect(code);
  const body = response.body;
  const tests = ["pm.test('Expected HTTP "+code+"', function () { pm.response.to.have.status("+code+"); });",
    "pm.test('JSON response', function () { pm.response.to.be.json; });"];
  if(code>=400) tests.push("pm.test('Useful error', () => pm.expect(pm.response.json().error).to.be.a('string'));");
  if(token && url==='/api/logout' && token==='adminToken') tests.push("pm.collectionVariables.unset('adminToken');");
  if(name==='Reject the logged-out token') tests.push("pm.collectionVariables.unset('playerToken');");
  if(Object.keys(save).length) {
    tests.push('if (pm.response.code === '+code+') {','  const body = pm.response.json();');
    for(const [key,field] of Object.entries(save)) {
      values[key] = field.split('.').reduce((obj,k)=>obj[k],body);
      tests.push("  pm.collectionVariables.set('"+key+"', body."+field+");");
    }
    tests.push('} else { pm.execution.setNextRequest(null); }');
  }
  if(body.token) body.token = '<JWT returned at runtime>';
  const event = [script('test',tests)];
  if(url==='/api/register') event.unshift(script('prerequest',[
    "pm.collectionVariables.set('runId', pm.variables.replaceIn('{{$guid}}').slice(0, 12));",
    "['playerToken','adminToken','gameId','entryId','userId','playerId'].forEach(k => pm.collectionVariables.unset(k));"
  ]));
  folder.item.push({name,request:spec,event,response:[{
    name:code+' | '+name, originalRequest:spec,status:STATUS_CODES[code],code,
    header:[{key:'Content-Type',value:'application/json; charset=utf-8'}],
    _postman_previewlanguage:'json',body:JSON.stringify(body,null,2)
  }]});
}
async function build() {
  process.env.ADMIN_PASSWORD = values.adminPassword;
  await seed(db,{production:false,rounds:4});
  const p='playerToken', a='adminToken';
  const login={email:'player-{{runId}}@example.com',password:'Demo-{{runId}}!'};
  const game={title:'Portal 2',developer:'Valve',genre:'Puzzle',releaseYear:2011};
  const entry={gameId:'{{gameId}}',status:'playing',hoursPlayed:4,notes:'Finish co-op next.'};
  section('01 • Sign in','Public registration always creates a player. The two logins save separate tokens.');
  await add('API overview','GET','/','Public service information.');
  await add('Database health','GET','/api/health','Public connectivity check.');
  await add('Require a bearer token','GET','/api/backlog','No token. Expect 401.',401);
  await add('Register a player','POST','/api/register','Supply a unique username, email and password.',201,null,{username:'Player-{{runId}}',...login},{playerId:'user.id',playerToken:'token'});
  await add('Player login','POST','/api/login','Save the returned token for player requests.',200,null,login,{playerToken:'token'});
  await add('My profile','GET','/api/me','Check the current player and role.',200,p);
  await add('Admin login','POST','/api/login','Use local seed credentials or a private environment override.',200,null,{email:'admin@example.com',password:'{{adminPassword}}'},{adminToken:'token'});
  section('02 • Accounts','Admins manage player accounts. Players can read, edit or remove themselves.');
  await add('Deny player access to directory','GET','/api/users','Player cannot list accounts.',403,p);
  await add('List users','GET','/api/users','Admin only. Account details omit password hashes.',200,a);
  const user={username:'Friend-{{runId}}',email:'friend-{{runId}}@example.com'};
  await add('Add a player','POST','/api/users','Admin creates a player account.',201,a,{...user,password:'Sample-{{runId}}!'},{userId:'id'});
  await add('Get player','GET','/api/users/{{userId}}','Admin or account owner. Use a positive integer ID.',200,a);
  await add('Edit player','PUT','/api/users/{{userId}}','Admin or owner. Replace username and email.',200,a,{...user,username:'Buddy-{{runId}}'});
  await add('Remove player','DELETE','/api/users/{{userId}}','Remove the temporary account and its entries.',200,a);
  await add('Find removed account','GET','/api/users/{{userId}}','A missing account returns 404.',404,a);
  section('03 • Games','Public reads. Only admins can change the shared catalog.');
  await add('List games','GET','/api/games','Optional q title search and exact genre filter.');
  await add('Search by title and genre','GET','/api/games?q=Skyrim&genre=RPG','Combine both filters.');
  await add('Block player catalog changes','POST','/api/games','Player cannot create games.',403,p,game);
  await add('Create game','POST','/api/games','Admin. Supply title, developer, genre and integer releaseYear.',201,a,game,{gameId:'id'});
  await add('Get game','GET','/api/games/{{gameId}}','Public. Look up a single catalog ID.');
  await add('Edit game','PUT','/api/games/{{gameId}}','Admin. Replace all four fields.',200,a,{...game,genre:'Puzzle-platformer'});
  section('04 • My backlog','Each account sees only its own entries. Omit userId. PUT replaces all editable fields.');
  await add('Reject invalid rating','POST','/api/backlog','Ratings must be integers from 1 to 10 or null.',400,p,{...entry,rating:12});
  await add('Start playing','POST','/api/backlog','Only gameId is required. Add optional status, hoursPlayed, notes and rating.',201,p,entry,{entryId:'id'});
  await add('Prevent duplicate','POST','/api/backlog','Only one entry per player and game.',409,p,entry);
  await add('List my games','GET','/api/backlog','Includes game details.',200,p);
  await add('Show in-progress games','GET','/api/backlog?status=playing','Filter by an exact status.',200,p);
  await add('Read my entry','GET','/api/backlog/{{entryId}}','Use the entry ID, distinct from the game ID.',200,p);
  await add('Protect private notes','GET','/api/backlog/{{entryId}}','Another account cannot see this entry, even as admin.',404,a);
  await add('Finish and rate','PUT','/api/backlog/{{entryId}}','Replace this entry and mark it finished.',200,p,{...entry,hoursPlayed:12,status:'finished',rating:9,notes:'Finished co-op.'});
  await add('Remove entry','DELETE','/api/backlog/{{entryId}}','Remove this entry without affecting the catalog.',200,p);
  section('05 • Clean up and log out','Remove only the test game and player created in this run. Logout revokes all tokens for that account.');
  await add('Delete game','DELETE','/api/games/{{gameId}}','Admin only. Also removes linked backlog entries.',200,a);
  await add('Player logout','POST','/api/logout','Invalidate the player token.',200,p);
  await add('Reject the logged-out token','GET','/api/me','An old token must fail.',401,p);
  await add('Delete test player','DELETE','/api/users/{{playerId}}','Admin removes the generated player.',200,a);
  await add('Admin logout','POST','/api/logout','Invalidate admin tokens.',200,a);
  fs.writeFileSync(path.join(__dirname,'Game_Backlog_API.postman_collection.json'),JSON.stringify(collection,null,2)+'\n');
  console.log('Captured',collection.item.flatMap(group=>group.item).length,'requests and responses.');
}
build().catch(error=>{ console.error(error.message);process.exitCode=1; }).finally(()=>db.sequelize.close());
