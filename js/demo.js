export const categories=[
 {id:'dev',name:'Development',icon:'code',color:'purple',position:0,published:true},
 {id:'ai',name:'AI Tools',icon:'sparkles',color:'peach',position:1,published:true},
 {id:'design',name:'Design',icon:'palette',color:'pink',position:2,published:true},
 {id:'learn',name:'Learning',icon:'book',color:'green',position:3,published:true},
 {id:'product',name:'Productivity',icon:'coffee',color:'blue',position:4,published:true}
];
export const folders=[{id:'frontend',category_id:'dev',parent_id:null,name:'Frontend',position:0},{id:'docs',category_id:'learn',parent_id:null,name:'Documentation',position:0},{id:'inspiration',category_id:'design',parent_id:null,name:'Inspiration',position:0},{id:'chat',category_id:'ai',parent_id:null,name:'AI Chatbots',position:0},{id:'tools',category_id:'product',parent_id:null,name:'Everyday tools',position:0}];
const rows=[
 ['MDN Web Docs','Resources for developers, by developers. The web’s most useful reference.','https://developer.mozilla.org','dev','frontend','M','dark',true],
 ['Claude','A thoughtful AI companion for writing, building, and figuring things out.','https://claude.ai','ai','chat','✳','peach',true],
 ['Mobbin','A growing library of real-world mobile and web design inspiration.','https://mobbin.com','design','inspiration','m','dark',true],
 ['freeCodeCamp','Learn to code with hands-on projects and a welcoming community.','https://freecodecamp.org','learn',null,'(f)','green',false],
 ['Figma','Where ideas take shape. Design, prototype, and create together.','https://figma.com','design',null,'F','pink',true],
 ['GitHub','A home for your code and the world’s open-source projects.','https://github.com','dev',null,'G','dark',false],
 ['Notion','Bring your notes, projects, and everyday ideas into one calm space.','https://notion.so','product','tools','N','cream',true],
 ['ChatGPT','Explore ideas, find answers, and get a little help with your next project.','https://chatgpt.com','ai','chat','◎','green',false],
 ['Lucide','Beautiful, consistent, open-source icons for your next project.','https://lucide.dev','design',null,'◈','peach',false],
 ['The Odin Project','Your open-source path to becoming a full-stack web developer.','https://theodinproject.com','learn',null,'O','cream',true],
 ['Supabase','Build your next idea with an open-source database and authentication.','https://supabase.com','dev',null,'ϟ','green',false],
 ['Todoist','Clear your mind and make room for what matters, one task at a time.','https://todoist.com','product','tools','✓','pink',false]
];
export const bookmarks=rows.map((r,i)=>({id:`demo-${i}`,title:r[0],description:r[1],url:r[2],category_id:r[3],folder_id:r[4],monogram:r[5],color:r[6],favorite:r[7],published:true,created_at:new Date(Date.UTC(2026,11,14-i)).toISOString()}));
