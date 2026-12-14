import {icon} from './icons.js';

export function setupPasswordVisibility(form) {
 const password=form.querySelector('[name="password"]');
 const wrapper=document.createElement('span');
 wrapper.className='password-field';
 password.id='login-password';
 const label=password.closest('label');
 const group=document.createElement('div');
 group.className='password-group';
 label.before(group);
 group.append(label,wrapper);
 label.htmlFor=password.id;
 wrapper.append(password);
 const toggle=document.createElement('button');
 toggle.type='button';
 toggle.className='password-toggle';
 toggle.setAttribute('aria-controls',password.id);
 function update(){
  const visible=password.type==='text';
  toggle.innerHTML=icon(visible?'eye-off':'eye');
  toggle.setAttribute('aria-label',visible?'Hide password':'Show password');
  toggle.setAttribute('title',visible?'Hide password':'Show password');
  toggle.setAttribute('aria-pressed',String(visible));
 }
 toggle.addEventListener('click',()=>{password.type=password.type==='password'?'text':'password';update();});
 wrapper.append(toggle);
 form.addEventListener('submit',()=>{password.type='password';update();});
 update();
}

export async function signOutCurrentSession(client) {
 if(!client)throw Error('No authentication client is available. Reload and try again.');
 // Sign out this browser, without ending sessions on other devices.
 const {error}=await client.auth.signOut({scope:'local'});
 if(error)throw error;
}
