import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

// PostgreSQL WASM runs the actual schema and policies, with Supabase's auth
// roles and auth.uid contract reproduced locally. No cloud credentials needed.
test('database authorization and hierarchy integration',async t=>{
 const db=new PGlite();
 const admin='00000000-0000-0000-0000-000000000001',other='00000000-0000-0000-0000-000000000002';
 const ids=Object.fromEntries(['cat','draftcat','root','child','hidden','hiddenchild','book','draftbook','hiddenbook','rootbook','draftcatbook','cat2'].map((n,i)=>[n,`10000000-0000-0000-0000-${String(i+1).padStart(12,'0')}`]));
 const as=async(role,uid='')=>{await db.exec(`reset role; set role ${role}; select set_config('request.jwt.claim.sub','${uid}',false);`);};
 try{
 await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated; insert into auth.users values('${admin}'),('${other}');`);
 await db.exec(await readFile(new URL('../database/schema.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../database/policies.sql',import.meta.url),'utf8'));
 await db.exec(`insert into public.admin_users values('${admin}');
 insert into public.categories(id,name,position,published) values('${ids.cat}','Development',0,true),('${ids.draftcat}','Hidden',1,false),('${ids.cat2}','Design',2,true);
 insert into public.folders(id,category_id,parent_id,name,published) values
 ('${ids.root}','${ids.cat}',null,'Root',true),('${ids.child}','${ids.cat}','${ids.root}','Child',true),
 ('${ids.hidden}','${ids.cat}',null,'Hidden',false),('${ids.hiddenchild}','${ids.cat}','${ids.hidden}','Hidden child',true);
 insert into public.bookmarks(id,category_id,folder_id,title,url,published) values
 ('${ids.book}','${ids.cat}','${ids.child}','Visible','https://visible.test',true),
 ('${ids.draftbook}','${ids.cat}',null,'Draft','https://draft.test',false),
 ('${ids.hiddenbook}','${ids.cat}','${ids.hiddenchild}','Hidden ancestor','https://hidden.test',true),
 ('${ids.rootbook}','${ids.cat}',null,'Visible root','https://root.test',true),
 ('${ids.draftcatbook}','${ids.draftcat}',null,'Hidden category','https://category.test',true);`);
 await t.test('anonymous reads exclude drafts and unpublished ancestors',async()=>{
  await as('anon');assert.equal((await db.query('select public.is_admin() as admin')).rows[0].admin,false);
  assert.equal((await db.query('select * from public.categories')).rows.length,2);
  assert.equal((await db.query('select * from public.folders')).rows.length,2);
  assert.deepEqual((await db.query('select title from public.bookmarks order by title')).rows.map(x=>x.title),['Visible','Visible root']);
 });
 await t.test('anonymous writes and allowlist access are denied',async()=>{
  for(const table of ['categories','folders','bookmarks']){
   await assert.rejects(db.exec(`delete from public.${table}`),/permission denied/);
   await assert.rejects(db.exec(`update public.${table} set published=false`),/permission denied/);
  }
  await assert.rejects(db.exec("insert into public.categories(name) values('Intruder')"),/permission denied/);
  await assert.rejects(db.exec(`insert into public.folders(name,category_id) values('Intruder','${ids.cat}')`),/permission denied/);
  await assert.rejects(db.exec(`insert into public.bookmarks(title,url,category_id) values('Intruder','https://bad.test','${ids.cat}')`),/permission denied/);
  await assert.rejects(db.exec('select * from public.admin_users'),/permission denied/);
 });
 await t.test('authenticated non-admins cannot write or promote themselves',async()=>{
  await as('authenticated',other);assert.equal((await db.query('select public.is_admin() as admin')).rows[0].admin,false);
  assert.equal((await db.query('select * from public.bookmarks')).rows.length,2);
  await assert.rejects(db.exec(`insert into public.admin_users values('${other}')`),/permission denied/);
  await assert.rejects(db.exec("insert into public.categories(name) values('Intruder')"),/row-level security/);
  await assert.rejects(db.exec(`insert into public.folders(name,category_id) values('Intruder','${ids.cat}')`),/row-level security/);
  await assert.rejects(db.exec(`insert into public.bookmarks(title,url,category_id) values('Intruder','https://bad.test','${ids.cat}')`),/row-level security/);
  for(const table of ['categories','folders','bookmarks']){
   assert.equal((await db.query(`update public.${table} set published=false returning id`)).rows.length,0);
   assert.equal((await db.query(`delete from public.${table} returning id`)).rows.length,0);
  }
  await assert.rejects(db.query('select public.swap_positions($1,$2,$3)',['categories',ids.cat,ids.cat2]),/Admin access required/);
 });
 await t.test('allowlisted admin can read drafts, create, edit and delete',async()=>{
  await as('authenticated',admin);assert.equal((await db.query('select public.is_admin() as admin')).rows[0].admin,true);
  assert.equal((await db.query('select * from public.bookmarks')).rows.length,5);
  const category=(await db.query("insert into public.categories(name) values('Test') returning id")).rows[0].id;
  const folder=(await db.query("insert into public.folders(name,category_id) values('Test',$1) returning id",[category])).rows[0].id;
  const b=(await db.query("insert into public.bookmarks(title,url,category_id,folder_id) values('Test','https://test.dev',$1,$2) returning id",[category,folder])).rows[0].id;
  await db.query('update public.bookmarks set favorite=true,published=false,category_id=$1,folder_id=null where id=$2',[ids.cat,b]);
  assert.equal((await db.query('select favorite from public.bookmarks where id=$1',[b])).rows[0].favorite,true);
  await db.query('update public.folders set name=$1 where id=$2',['Renamed',folder]);
  await db.query('update public.categories set name=$1 where id=$2',['Renamed',category]);
  await db.query('delete from public.bookmarks where id=$1',[b]);
  await db.query('delete from public.folders where id=$1',[folder]);
  await db.query('delete from public.categories where id=$1',[category]);
 });
 await t.test('folder cycles and cross-category relations are rejected',async()=>{
  await assert.rejects(db.query('update public.folders set parent_id=$1 where id=$2',[ids.child,ids.root]),/ancestors/);
  await assert.rejects(db.query('update public.bookmarks set category_id=$1 where id=$2',[ids.cat2,ids.book]),/must belong/);
  await assert.rejects(db.query("insert into public.folders(name,category_id,parent_id) values('Bad',$1,$2)",[ids.cat2,ids.root]),/same category/);
  await assert.rejects(db.query('update public.folders set category_id=$1 where id=$2',[ids.cat2,ids.root]),/cannot change category/);
 });
 await t.test('reordering is atomic and limited to siblings',async()=>{
  await db.query('select public.swap_positions($1,$2,$3)',['categories',ids.cat,ids.cat2]);
  assert.equal((await db.query('select position from public.categories where id=$1',[ids.cat])).rows[0].position,2);
  await assert.rejects(db.query('select public.swap_positions($1,$2,$3)',['folders',ids.root,ids.child]),/sibling/);
 });
 await t.test('folder removal retains bookmarks at category root; category deletion cascades',async()=>{
  await db.query('delete from public.folders where id=$1',[ids.root]);
  assert.equal((await db.query('select folder_id from public.bookmarks where id=$1',[ids.book])).rows[0].folder_id,null);
  assert.equal((await db.query('select * from public.folders where id=$1',[ids.child])).rows.length,0);
  await db.query('delete from public.categories where id=$1',[ids.cat]);
  assert.equal((await db.query('select * from public.bookmarks where category_id=$1',[ids.cat])).rows.length,0);
 });
 }finally{await db.close();}
});
