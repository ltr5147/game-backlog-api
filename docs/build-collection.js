// Rebuild documentation examples from real requests against an isolated database.
const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const { createDatabase } = require('../database/models');
const { createApp } = require('../server');
(async () => {
 const db=createDatabase(':memory:');
 try {
  await db.sequelize.sync();
  const app=createApp(db,{logging:false});
  const user=await db.User.create({username:'Logan',email:'logan@example.com'});
  const game=await db.Game.create({title:'Skyrim',developer:'Bethesda Game Studios',genre:'RPG',releaseYear:2011});
  await db.BacklogEntry.create({userId:user.id,gameId:game.id,status:'playing',hoursPlayed:42});
  const samples={users:{username:'PortfolioPlayer',email:'player@example.com'},games:{title:'Portal 2',developer:'Valve',genre:'Puzzle',releaseYear:2011},backlog:{userId:1,gameId:1,status:'playing',hoursPlayed:10,rating:9,notes:'Enjoying this game.'}};
  const collection={info:{name:'Game Backlog API - MVP',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',description:'Logan Runyan - Users, games, and backlog CRUD. Start the local server, then use baseUrl. No authentication in this MVP. Saved examples were generated with real Supertest requests against a separate in-memory database. PUT requires complete required fields. 400 invalid input; 404 missing; 409 duplicate. Deletes cascade from users/games to backlog entries.'},variable:[{key:'baseUrl',value:'http://localhost:3000',type:'string'}],item:[]};
  for(const resource of ['users','games','backlog']){
   const folder={name:resource,item:[]};
   for(const [method,suffix,label] of [['GET','','List all'],['GET','/1','Get one'],['POST','','Create'],['PUT','/1','Update'],['DELETE','/1','Delete']]){
    // Restore independent fixtures for each documentation request.
    await db.BacklogEntry.destroy({where:{}});await db.User.destroy({where:{}});await db.Game.destroy({where:{}});
    await db.User.create({id:1,username:'Logan',email:'logan@example.com'});
    await db.Game.create({id:1,title:'Skyrim',developer:'Bethesda Game Studios',genre:'RPG',releaseYear:2011});
    if(!(method==='POST'&&resource==='backlog'))await db.BacklogEntry.create({id:1,userId:1,gameId:1,status:'playing',hoursPlayed:42});
    const url=`{{baseUrl}}/api/${resource}${suffix}`;
    const req={method,header:[],url,description:`${label} ${resource}. ${resource==='backlog'?'userId and gameId reference existing records. ':''}POST returns 201; other successful actions return 200. ${method==='PUT'?'Include all required fields; omitted optional fields reset to defaults.':''}`};
    if(['POST','PUT'].includes(method)){req.header=[{key:'Content-Type',value:'application/json'}];req.body={mode:'raw',raw:JSON.stringify(samples[resource],null,2),options:{raw:{language:'json'}}};}
    let call=request(app)[method.toLowerCase()](`/api/${resource}${suffix}`);if(req.body)call=call.send(samples[resource]);
    const result=await call;
    if(result.status!==(method==='POST'?201:200))throw new Error(`${method} ${url} unexpectedly returned ${result.status}`);
    const example=(name,response,originalRequest=req)=>({name,originalRequest,status:response.status===201?'Created':response.status===200?'OK':response.status===400?'Bad Request':'Not Found',code:response.status,_postman_previewlanguage:'json',header:[{key:'Content-Type',value:'application/json'}],body:JSON.stringify(response.body,null,2)});
    const item={name:`${label} ${resource}`,request:req,response:[example(`Successful ${method} - ${resource}`,result)]};
    if(['POST','PUT'].includes(method)){
      const bad=await request(app)[method.toLowerCase()](`/api/${resource}${suffix}`).send({});
      // DELETE is separate; PUT record remains available after successful update.
      item.response.push(example('Error 400 - Invalid fields',bad,{...req,body:{mode:'raw',raw:'{}',options:{raw:{language:'json'}}}}));
    }else if(suffix){
      const bad=await request(app)[method.toLowerCase()](`/api/${resource}/999999`);
      item.response.push(example('Error 404 - Resource not found',bad,{...req,url:`{{baseUrl}}/api/${resource}/999999`}));
    }
    folder.item.push(item);
   }
   collection.item.push(folder);
  }
  fs.writeFileSync(path.join(__dirname,'Game_Backlog_API.postman_collection.json'),JSON.stringify(collection,null,2));
  console.log('Generated 15 CRUD requests and verified response examples.');
 }finally{await db.sequelize.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
