import {icon} from './icons.js';
import {themeToggle} from './theme-control.js';
import {signOutCurrentSession} from './auth-controls.js';
import {loadLibrary,isAdmin,configured,getClient} from './supabase.js';
import {escapeHTML as esc,safeURL,folderPath,filterBookmarks} from './utils.js';
import {openEditor,openManager} from './admin.js';
const app=document.querySelector('#app');
let data={categories:[],folders:[],bookmarks:[]},admin=false,signedIn=false,signingOut=false,leavingSession=false;
const adminPage=location.pathname.endsWith('/admin.html');
const state={category:'',folder:'',tab:'all',search:'',sort:'newest',view:localStorage.getItem('library-view')||'grid'};
let toastTimer;
export function toast(message){const t=document.querySelector('#toast');t.textContent=message;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),4000);}
const brand=`<a href="./index.html" class="brand"><img src="./assets/logo.svg" alt="" width="36" height="36">little library<span class="brand-dot">.</span></a>`;
const navButton=(key,label,ico,count='')=>`<button class="nav-button ${state.tab===key&&!state.category?'active':''}" data-tab="${key}">${icon(ico)}${label}${count!==''?`<span class="count">${count}</span>`:''}</button>`;
function render(){
 const categories=data.categories;
 app.innerHTML=`<aside class="sidebar">${brand}<nav aria-label="Library">${navButton('all','All bookmarks','grid',data.bookmarks.length)}${navButton('favorites','Favorites','star')}${navButton('recent','Recently added','clock')}<div class="nav-label">COLLECTIONS</div><div class="nav-group">${categories.map(c=>`<button class="nav-button ${state.category===c.id?'active':''}" data-category="${esc(c.id)}"><span class="category-dot ${esc(c.color)}"></span>${esc(c.name)}</button>`).join('')}</div></nav><div class="sidebar-note">${icon('book')}<strong>A good find deserves a home.</strong>A little collection of useful things<br>from around the internet.</div><div class="sidebar-footer">Curated with curiosity ${icon('sparkles')}</div></aside>
 <div class="main-shell"><header class="topbar">${brand}<div class="breadcrumb">${icon('book')}${icon('chevron')}<span>Your daily dose of discovery</span></div><div class="top-actions">${themeToggle}<span class="public-label">${icon('globe')}A public collection</span>${signedIn?`<button class="outline-button sign-out-button" id="sign-out" aria-label="Log out" title="Log out">${icon('logout')}<span>Log out</span></button>`:`<a class="outline-button" href="./login.html" aria-label="Admin login" title="Admin login">${icon('lock')}Admin login</a>`}</div></header>
 <main class="content"><div class="welcome-row"><div><span class="eyebrow">GOOD FINDS, KEPT TOGETHER</span><h1>Your little corner of the internet<span style="color:#9784d3">.</span></h1><p>Useful tools, fresh inspiration, and things worth keeping.<br>A thoughtfully curated collection, open to everyone.</p></div><div class="welcome-illustration" aria-hidden="true"><div class="paper"></div><div class="paper front">${icon('book')}</div><span class="mini-star">✦</span><span class="mini-star two">✧</span></div></div>
 <div class="search-wrap">${icon('search')}<input id="search" type="search" aria-label="Search bookmarks" placeholder="Find your next favorite website…" value="${esc(state.search)}"><span class="search-shortcut" aria-hidden="true">/</span></div>
 ${admin?`<div class="admin-bar"><strong>Your curator workspace</strong><button class="primary" id="add-bookmark">${icon('plus')}Add bookmark</button><button class="outline-button" id="manage-categories">Categories</button><button class="outline-button" id="manage-folders">Folders</button></div>`:''}
 ${!configured?`<div class="setup-banner">${icon('sparkles')}<span>You’re exploring the sample collection. Connect Supabase to make this library your own.</span><a href="./login.html">Setup info</a></div>`:''}
 <section aria-labelledby="category-heading"><div class="section-heading"><h2 id="category-heading">Explore by category</h2><small>A place for every interest</small></div><div class="category-cards">${categories.map(c=>`<button class="category-card ${esc(c.color)} ${state.category===c.id?'selected':''}" data-category="${esc(c.id)}" aria-pressed="${state.category===c.id}">${icon(c.icon)}<strong>${esc(c.name)}</strong><small>${data.bookmarks.filter(b=>b.category_id===c.id).length} bookmarks</small></button>`).join('')}</div></section>
 <section aria-label="Bookmarks"><div class="library-toolbar"><div class="tabs" role="tablist" aria-label="Bookmark collection">${[['all','All bookmarks','grid'],['favorites','Favorites','star'],['recent','Recently added','clock']].map(([key,label,ico])=>`<button class="tab ${state.tab===key?'active':''}" data-tab="${key}" role="tab" aria-selected="${state.tab===key}">${icon(ico)}${label}${key==='all'?`<span class="tab-count">${data.bookmarks.length}</span>`:''}</button>`).join('')}</div><div class="toolbar-actions"><select class="sort-select" id="sort" aria-label="Sort bookmarks"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="alpha">Alphabetical A–Z</option></select><div class="view-buttons" aria-label="View style"><button class="view-button ${state.view==='grid'?'active':''}" data-view="grid" aria-label="Grid view" aria-pressed="${state.view==='grid'}">${icon('grid')}</button><button class="view-button ${state.view==='list'?'active':''}" data-view="list" aria-label="List view" aria-pressed="${state.view==='list'}">${icon('list')}</button></div></div></div>
 <div id="folder-browser"></div><div class="results-heading"><h2 id="results-title"></h2><p id="result-count" aria-live="polite"></p></div><div id="bookmark-grid" class="bookmark-grid ${state.view==='list'?'list-view':''}"></div></section><footer class="library-footer">A few good links can open a whole new world.<br>Made with ${icon('heart')} & a little curiosity.</footer></main></div>
 <nav class="bottom-nav" aria-label="Mobile library">${[['all','Explore','grid'],['favorites','Favorites','star'],['recent','Recent','clock']].map(([key,label,ico])=>`<button data-tab="${key}" class="${state.tab===key?'active':''}">${icon(ico)}${label}</button>`).join('')}<button id="mobile-search">${icon('search')}Search</button></nav>`;
 document.querySelector('#sort').value=state.sort;
 bind();renderResults();
}
function renderResults(){
 const category=data.categories.find(c=>c.id===state.category);
 const folders=data.folders.filter(f=>f.category_id===state.category&&f.parent_id===(state.folder||null));
 document.querySelector('#folder-browser').innerHTML=state.category?`<div class="folder-browser"><button class="folder-chip ${!state.folder?'active':''}" data-folder="">${icon('folder')}All ${esc(category?.name)}</button>${state.folder?`<button class="folder-chip" data-folder="${esc(data.folders.find(f=>f.id===state.folder)?.parent_id||'')}">${icon('up')}Up one level</button><span class="folder-chip active">${esc(folderPath(data.folders,state.folder))}</span>`:''}${folders.map(f=>`<button class="folder-chip" data-folder="${esc(f.id)}">${icon('folder')}${esc(f.name)}</button>`).join('')}<button class="clear-filter" id="clear-category">Clear category</button></div>`:'';
 const results=filterBookmarks(data,state);
 document.querySelector('#results-title').textContent=state.search?'Search results':category?.name||({all:'All bookmarks',favorites:'A few personal favorites',recent:'Freshly added'}[state.tab]);
 document.querySelector('#result-count').textContent=`${results.length} ${results.length===1?'bookmark':'bookmarks'}${state.search?' found':' to explore'}`;
 document.querySelector('#bookmark-grid').innerHTML=results.length?results.map(card).join(''):`<div class="empty-state">${icon('search')}<h3>No bookmarks here yet.</h3><p>${state.search?'Try a different word or clear your filters.':'A little space for your next good discovery.'}</p><button class="outline-button" id="reset-filters">Show all bookmarks</button></div>`;
 document.querySelectorAll('.favicon img').forEach(img=>{img.onerror=()=>img.remove();});
 document.querySelectorAll('[data-folder]').forEach(b=>b.onclick=()=>{state.folder=b.dataset.folder;renderResults();});
 document.querySelector('#clear-category')?.addEventListener('click',()=>{state.category='';state.folder='';render();});
 document.querySelector('#reset-filters')?.addEventListener('click',()=>{Object.assign(state,{search:'',category:'',folder:'',tab:'all'});render();});
 document.querySelectorAll('[data-favorite]').forEach(b=>b.onclick=async()=>{if(!admin){toast('Favorites are the curator’s hand-picked recommendations.');return;}const bookmark=data.bookmarks.find(x=>x.id===b.dataset.favorite);try{const {saveRecord}=await import('./supabase.js');await saveRecord('bookmarks',{id:bookmark.id,favorite:!bookmark.favorite});await refresh();}catch(e){toast(e.message);}});
 document.querySelectorAll('[data-edit-bookmark]').forEach(b=>b.onclick=()=>openEditor('bookmarks',data.bookmarks.find(x=>x.id===b.dataset.editBookmark),data,refresh));
 document.querySelectorAll('[data-delete-bookmark]').forEach(b=>b.onclick=()=>openManager('delete-bookmark',data,refresh,b.dataset.deleteBookmark));
}
function card(b){const c=data.categories.find(x=>x.id===b.category_id),url=safeURL(b.url);let host='Invalid URL';if(url)host=new URL(url).hostname.replace(/^www\./,'');const f=data.folders.find(x=>x.id===b.folder_id);return `<article class="bookmark-card"><div class="card-top"><span class="favicon ${esc(b.color||c?.color||'purple')}">${esc(b.monogram||b.title.charAt(0))}${!b.id.startsWith('demo-')&&url?`<img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}</span><button class="star-button ${b.favorite?'favorited':''}" data-favorite="${esc(b.id)}" aria-label="${admin?'Toggle favorite for':'Curator favorite status for'} ${esc(b.title)}" aria-pressed="${b.favorite}">${icon('star')}</button></div><h3>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(b.title)}</a>`:esc(b.title)}${!b.published?'<span class="status-badge">Draft</span>':''}</h3><p class="description">${esc(b.description)}</p><div class="card-url">${icon('globe')}${esc(host)}</div><div class="card-footer"><span class="badge ${esc(c?.color||'purple')}">${esc(c?.name||'Uncategorized')}</span>${f?`<span class="folder-label" title="${esc(folderPath(data.folders,f.id))}">${icon('folder')}${esc(f.name)}</span>`:''}${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(b.title)} in a new tab">${icon('external')}</a>`:''}</div>${admin?`<div class="admin-controls"><button class="icon-button" data-edit-bookmark="${esc(b.id)}" aria-label="Edit ${esc(b.title)}">${icon('edit')}</button><button class="icon-button danger" data-delete-bookmark="${esc(b.id)}" aria-label="Delete ${esc(b.title)}">${icon('trash')}</button></div>`:''}</article>`;}
function bind(){
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{state.tab=b.dataset.tab;state.category='';state.folder='';render();});
 document.querySelectorAll('[data-category]').forEach(b=>b.onclick=()=>{state.category=state.category===b.dataset.category?'':b.dataset.category;state.folder='';render();});
 document.querySelector('#search').oninput=e=>{state.search=e.target.value;renderResults();};
 document.querySelector('#sort').onchange=e=>{state.sort=e.target.value;if(state.tab==='recent'){state.tab='all';render();}else renderResults();};
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{state.view=b.dataset.view;localStorage.setItem('library-view',state.view);render();});
 document.querySelector('#mobile-search').onclick=()=>{document.querySelector('#search').focus();document.querySelector('#search').scrollIntoView({block:'center'});};
 document.querySelector('#sign-out')?.addEventListener('click',async event=>{
  if(signingOut)return;
  const button=event.currentTarget;
  signingOut=true;button.disabled=true;button.setAttribute('aria-busy','true');
  button.innerHTML=`${icon('logout')}<span>Please wait…</span>`;
  try{await signOutCurrentSession(await getClient());leaveAdminSession();}
  catch(error){signingOut=false;button.disabled=false;button.removeAttribute('aria-busy');button.innerHTML=`${icon('logout')}<span>Log out</span>`;toast(`Could not log out: ${error.message}`);}
 });
 document.querySelector('#add-bookmark')?.addEventListener('click',()=>openEditor('bookmarks',{},data,refresh));
 document.querySelector('#manage-categories')?.addEventListener('click',()=>openManager('categories',data,refresh));
 document.querySelector('#manage-folders')?.addEventListener('click',()=>openManager('folders',data,refresh));
}
async function refresh(){const loaded=await loadLibrary();if(leavingSession)return;data=loaded;render();}
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();document.querySelector('#search')?.focus();}});
function leaveAdminSession(){
 if(leavingSession)return;
 leavingSession=true;
 signedIn=false;admin=false;
 document.querySelector('#admin-dialog')?.remove();
 // Discard drafts and management controls before navigating or restoring history.
 data={categories:[],folders:[],bookmarks:[]};app.replaceChildren();
 location.replace('./index.html');
}
// Recheck authorization if the browser restores a logged-in page from history.
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
try{
 const db=await getClient();
 if(db){const {data:{session},error}=await db.auth.getSession();if(error)throw error;signedIn=Boolean(session);}
 admin=await isAdmin();
 if(adminPage&&!admin){location.replace('./login.html');}
 else{
  // Keep this callback synchronous; do not call auth methods inside it.
  db?.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'&&(signedIn||admin))leaveAdminSession();});
  await refresh();
 }
}catch(e){app.innerHTML=`<main class="login-page"><section class="login-card"><h1>Couldn’t open the library.</h1><p>${esc(e.message)}</p><button class="primary" id="retry">Try again</button><a class="back-link" href="./login.html">Admin sign in</a></section></main>`;document.querySelector('#retry').onclick=()=>location.reload();}
