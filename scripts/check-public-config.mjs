// Validate frontend configuration before publishing without printing its values.
import {SUPABASE_URL,SUPABASE_ANON_KEY} from '../js/config.js';
if(!SUPABASE_URL||!SUPABASE_ANON_KEY)throw Error('Supabase configuration is incomplete.');
const url=new URL(SUPABASE_URL);
if(url.protocol!=='https:')throw Error('Use your HTTPS Supabase project URL.');
if(SUPABASE_ANON_KEY.startsWith('sb_publishable_')){
 console.log('Frontend config verified: HTTPS project URL and publishable key.');
}else{
 let claims;
 try{claims=JSON.parse(Buffer.from(SUPABASE_ANON_KEY.split('.')[1],'base64url').toString());}catch{throw Error('Use a Supabase publishable key or legacy anon key.');}
 if(claims.role!=='anon')throw Error('This key is not safe for frontend publication. Use a publishable or anon key.');
 console.log('Frontend config verified: HTTPS project URL and legacy anon key.');
}
