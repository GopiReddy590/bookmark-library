import {test} from 'node:test';
import assert from 'node:assert/strict';
import {signOutCurrentSession} from '../js/auth-controls.js';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('logout explicitly ends the current browser session',async()=>{
 const calls=[];
 await signOutCurrentSession({auth:{signOut:async options=>{calls.push(options);return {error:null};}}});
 assert.deepEqual(calls,[{scope:'local'}]);
});
test('logout failures remain visible to the caller instead of reporting success',async()=>{
 const error=new Error('Network unavailable');
 await assert.rejects(signOutCurrentSession({auth:{signOut:async()=>({error})}}),error);
 await assert.rejects(signOutCurrentSession({auth:{signOut:async()=>{throw error;}}}),error);
});
test('logout handles a missing client with an actionable error',async()=>{
 await assert.rejects(signOutCurrentSession(null),/Reload and try again/);
});

test('bundled Supabase client removes its session and emits SIGNED_OUT',async()=>{
 const runtime={console,URL,Headers,Request,Response,fetch,setTimeout,clearTimeout,setInterval,clearInterval,crypto,atob,btoa,AbortController};
 vm.runInNewContext(await readFile(new URL('../assets/vendor/supabase.js',import.meta.url),'utf8'),runtime);
 const requests=[];
 const user={id:'00000000-0000-0000-0000-000000000001',aud:'authenticated',email:'test@example.com'};
 const client=runtime.supabase.createClient('https://example.supabase.co','public-test-key',{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  global:{fetch:async(url)=>{
   requests.push(String(url));
   const logout=String(url).includes('/logout');
   return new Response(logout?null:JSON.stringify(user),{status:logout?204:200,headers:{'Content-Type':'application/json'}});
  }}
 });
 const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
 const jwt=`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:user.id,aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600})}.test`;
 const {error}=await client.auth.setSession({access_token:jwt,refresh_token:'test-refresh'});
 assert.equal(error,null);
 assert.ok((await client.auth.getSession()).data.session);
 const events=[];
 const {data:{subscription}}=client.auth.onAuthStateChange(event=>events.push(event));
 try{
  await signOutCurrentSession(client);
  assert.equal((await client.auth.getSession()).data.session,null);
  assert.ok(events.includes('SIGNED_OUT'));
  assert.ok(requests.some(url=>url.includes('/logout?scope=local')));
 }finally{subscription.unsubscribe();}
});
