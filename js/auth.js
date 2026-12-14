import {getClient,configured,isAdmin} from './supabase.js';
import {themeToggle} from './theme-control.js';
import {setupPasswordVisibility} from './auth-controls.js';
document.querySelector('.login-page').insertAdjacentHTML('afterbegin',themeToggle.replace('class="theme-toggle"','class="theme-toggle login-theme"'));
const form=document.querySelector('#login-form'),error=document.querySelector('#login-error');
setupPasswordVisibility(form);
if(!configured){error.textContent='Setup needed: add your Supabase project URL and public key in js/config.js.';form.querySelector('[type="submit"]').disabled=true;}
form.addEventListener('submit',async e=>{e.preventDefault();const button=form.querySelector('[type="submit"]');button.disabled=true;error.textContent='';try{const values=new FormData(form),db=await getClient();const result=await db.auth.signInWithPassword({email:values.get('email'),password:values.get('password')});if(result.error)throw result.error;if(!await isAdmin()){await db.auth.signOut({scope:'local'});throw Error('This account does not have admin access.');}location.href='./admin.html';}catch(err){error.textContent=err.message;}finally{button.disabled=false;}});
