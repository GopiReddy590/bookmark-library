import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
import * as demo from './demo.js';
export const configured=Boolean(SUPABASE_URL&&SUPABASE_ANON_KEY);
let clientPromise;
export async function getClient(){
 if(!configured)return null;
 if(!clientPromise)clientPromise=(async()=>{await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('../assets/vendor/supabase.js',import.meta.url).href;script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('Could not load the database client. Check your connection and reload.'));};document.head.append(script);});return window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);})().catch(error=>{clientPromise=null;throw error;});
 return clientPromise;
}
export async function isAdmin(){const db=await getClient();if(!db)return false;const {data:{user},error}=await db.auth.getUser();if(error||!user)return false;const result=await db.rpc('is_admin');if(result.error)throw result.error;return result.data===true;}
export async function loadLibrary(){
 if(!configured)return structuredClone({categories:demo.categories,folders:demo.folders,bookmarks:demo.bookmarks});
 const db=await getClient(),tables=['categories','folders','bookmarks'];
 const read=async table=>{const rows=[];let offset=0;for(;;){const {data,error}=await db.from(table).select('*').order(table==='bookmarks'?'created_at':'position',{ascending:table!=='bookmarks'}).order('id').range(offset,offset+499);if(error)throw error;rows.push(...data);if(data.length<500)break;offset+=500;}return rows;};
 const results=await Promise.all(tables.map(read));return Object.fromEntries(tables.map((table,i)=>[table,results[i]]));
}
export async function saveRecord(table,record){const db=await getClient();if(!db)throw Error('Connect Supabase before making changes.');const result=record.id?await db.from(table).update(record).eq('id',record.id):await db.from(table).insert(record);if(result.error)throw result.error;}
export async function deleteRecord(table,id){const db=await getClient();const {error}=await db.from(table).delete().eq('id',id);if(error)throw error;}
