(()=>{
const CM='https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/';
const area=$('code'),dark=matchMedia('(prefers-color-scheme: dark)').matches;
const cm=CodeMirror.fromTextArea(area,{lineNumbers:true,indentUnit:4,theme:dark?'material-darker':'default'});
Object.defineProperty(area,'value',{get:()=>cm.getValue(),set:v=>cm.setValue(v)});
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.async=false;s.onload=ok;s.onerror=()=>no(Error('Could not load '+src));document.head.append(s)});
script(CM+'addon/mode/simple.min.js').then(()=>Promise.all(['xml','javascript','css','htmlmixed','clike','python','php','go','rust','sql','ruby','shell','yaml','lua','swift'].map(m=>script(`${CM}mode/${m}/${m}.min.js`)))).then(mode);
function mode(){const m={JavaScript:'javascript',TypeScript:'text/typescript',JSON:'application/json',Python:'python',Java:'text/x-java',C:'text/x-csrc','C++':'text/x-c++src','C#':'text/x-csharp',PHP:'application/x-httpd-php',Go:'go',Rust:'rust',SQL:'sql',Ruby:'ruby',Shell:'shell',HTML:'htmlmixed',CSS:'css',XML:'xml',YAML:'yaml',Lua:'lua',Swift:'swift',Kotlin:'text/x-kotlin',Dart:'application/dart'};cm.setOption('mode',m[lang()]||null)}
$('lang').addEventListener('change',mode);let timer;cm.on('change',()=>{clearTimeout(timer);timer=setTimeout(mode,600)});
const say=t=>$('status').textContent=t;
let worker,seq=0;const waiting={};
function kill(msg){worker?.terminate();worker=null;for(const i in waiting){clearTimeout(waiting[i].t);waiting[i].no(Error(msg));delete waiting[i]}}
function job(data){
 if(!worker){worker=new Worker('worker.js');
  worker.onmessage=({data})=>{const w=waiting[data.id];if(!w)return;delete waiting[data.id];clearTimeout(w.t);data.err?w.no(Error(data.err)):w.ok(data.r)};
  worker.onerror=e=>kill(e.message||'Background task failed')}
 const id=++seq;return new Promise((ok,no)=>{waiting[id]={ok,no,t:setTimeout(()=>kill('This took too long and was stopped'),90000)};worker.postMessage({id,...data})})}
const more=document.createElement('button');more.textContent='Show more';more.hidden=true;$('list').after(more);
function render(errors){
 errors.sort((a,b)=>a[0]-b[0]);$('list').innerHTML='';let shown=0;
 (more.onclick=()=>{for(const[n,msg]of errors.slice(shown,shown+200)){const li=document.createElement('li');li.tabIndex=0;li.textContent=`Line ${n}: ${msg}`;
   li.onclick=li.onkeydown=()=>{cm.focus();cm.setSelection({line:n-1,ch:0},{line:n-1});cm.scrollIntoView(null,100)};$('list').append(li)}
  shown+=200;more.hidden=shown>=errors.length})()}
const opts=document.createElement('div');opts.className='row';
opts.innerHTML=`<label><input type="checkbox" id="live" checked> Check as I type</label><label><input type="checkbox" id="cc"> Confirm C and C++ with a real compiler (sends code to the server)</label><button id="save">Download code</button>`;
$('status').before(opts);
async function compiler(code,L){
 const d=await runCode({lang:L,code,files:[],options:'-fsyntax-only'});
 const found=[...d.compile.matchAll(/^prog\.\w+:(\d+):\d+: (?:fatal )?error: (.*)$/gm)].map(m=>[+m[1],m[2]]);
 return found.length?found:/error/.test(d.compile)?[[1,d.compile.slice(0,300)]]:[]}
async function check(manual){const L=lang(),code=area.value;say('Checking…');
 const real=manual===true&&$('cc').checked&&(L==='C'||L==='C++');
 const r=real?{errors:await compiler(code,L),full:true}:L==='XML'?{errors:findErrors(code,L),full:true}:await job({op:'check',code,L});
 if(area.value!==code||lang()!==L)return;
 render(r.errors);say(`${L}: `+(r.errors.length?`${r.errors.length} problem(s) found`:r.full?'no syntax errors found':'no problems in the basic checks')+(real?' by the compiler':!r.errors.length&&/^(Java|C|C\+\+|C#|Go|Rust|Kotlin|Swift|TypeScript)$/.test(L)?'. Run it to confirm with the compiler.':''))}
const guard=f=>async()=>{try{await f()}catch(x){say(x.message)}};
let before=null;
$('check').onclick=guard(()=>check(true));
$('format').onclick=guard(async()=>{const code=area.value,L=lang();say('Formatting…');
 let r=await job({op:'format',code,L});
 if(r.blocked&&L==='Python'){render(r.blocked);
  if(!r.blocked.some(e=>/indent|dedent/i.test(e[1])))return say('Not formatted. Python code cannot be formatted until the listed errors are fixed.');
  if(!confirm('Try to repair the indentation? This is a best guess and can change what the code does, so check the changed lines. You can use Undo.'))return say('Nothing was changed.');
  const fix=await job({op:'repair',code,L});
  if(area.value!==code)return say('The code changed. Format again.');
  before=code;area.value=fix.out;await check();
  return say(`Changed the indentation of ${fix.changed.length} line(s), starting at line ${fix.changed[0]}. ${fix.left} problem(s) left. Check the changes before using the code.`)}
 if(r.blocked){render(r.blocked);
  if(!confirm(`Found ${r.blocked.length} possible error(s). Formatting broken code can jumble it. Format anyway?`))return say('Not formatted. Fix the listed errors first.');
  r=await job({op:'format',code,L,force:true})}
 if(area.value!==code)return say('The code changed. Format again.');
 before=code;area.value=r.out;await check()});
$('undo').onclick=()=>{if(before!==null)area.value=before};
const EXT={js:'JavaScript',mjs:'JavaScript',jsx:'JavaScript',ts:'TypeScript',py:'Python',java:'Java',c:'C',h:'C',cpp:'C++',cc:'C++',hpp:'C++',cs:'C#',php:'PHP',go:'Go',rs:'Rust',sql:'SQL',rb:'Ruby',sh:'Shell',html:'HTML',css:'CSS',json:'JSON',xml:'XML',yml:'YAML',yaml:'YAML',lua:'Lua',kt:'Kotlin',swift:'Swift',dart:'Dart'};
let filename='code.txt',typing;
$('file').onchange=guard(async()=>{const f=$('file').files[0];if(!f)return;
 if(f.size>5e6)return say('That file is over 5 MB, too large to open here.');
 filename=f.name;$('lang').value=EXT[f.name.split('.').pop().toLowerCase()]||'Auto';area.value=await f.text();mode()});
$('save').onclick=async()=>{const C=self.Capacitor;
 if(C&&C.isNativePlatform&&C.isNativePlatform()){try{const{uri}=await C.Plugins.Filesystem.writeFile({path:filename,data:area.value,directory:'CACHE',encoding:'utf8'});await C.Plugins.Share.share({files:[uri]})}catch(e){say(e.message)}return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([area.value]));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
try{area.value=localStorage.getItem('draft')||''}catch{}
cm.on('change',()=>{clearTimeout(typing);typing=setTimeout(()=>{try{localStorage.setItem('draft',area.value)}catch{}
 if($('live').checked&&area.value.trim())guard(check)()},900)});
cm.setOption('extraKeys',{'Ctrl-Enter':()=>$('run').click(),'Cmd-Enter':()=>$('run').click(),'Shift-Ctrl-F':()=>$('format').click()});
const box=document.createElement('section');
box.innerHTML=`<h2>Run a project</h2><p>Choose a folder, a .zip file or several files. Library folders such as venv and node_modules are skipped.</p>
<div class="row"><select id="ptype" aria-label="Project type"><option>Python</option><option>C</option><option>C++</option><option>Java</option></select>
<input id="pmain" placeholder="Start file (optional), e.g. src/app.py" aria-label="Start file"></div>
<div class="row"><label>Folder <input type="file" id="pdir" webkitdirectory multiple></label><label>Files or zip <input type="file" id="pfiles" multiple></label><button class="main" id="prun">Run project</button></div><pre id="pout" role="status"></pre>`;
$('preview').parentNode.append(box);
for(const[a,b]of[['pdir','pfiles'],['pfiles','pdir']])$(a).onchange=()=>$(b).value='';
const SKIP=/(^|\/)(\.[^/]+|node_modules|__MACOSX|__pycache__|venv|env|site-packages|dist|build|target)\//;
const KEEP={Python:/\.(py|txt|json|csv|ini|toml|ya?ml)$/i,C:/\.(c|h|txt|csv)$/i,'C++':/\.(cpp|cc|cxx|c|h|hpp|hh|txt|csv)$/i,Java:/\.(java|txt|csv|json|properties)$/i};
async function collect(type){
 const picked=[...$('pdir').files,...$('pfiles').files];let list=[];
 if(picked.length===1&&/\.zip$/i.test(picked[0].name)){
  if(!self.JSZip)await script('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
  const z=await JSZip.loadAsync(picked[0]);
  list=Object.values(z.files).filter(f=>!f.dir).map(f=>({path:f.name,read:()=>f.async('string')}))}
 else list=picked.map(f=>({path:f.webkitRelativePath||f.name,size:f.size,read:()=>f.text()}));
 const top=(list[0]?.path.split('/')[0]||'')+'/';
 if(list.every(f=>f.path.startsWith(top)))list.forEach(f=>f.path=f.path.slice(top.length));
 return list.filter(f=>!SKIP.test(f.path)&&KEEP[type].test(f.path)&&!(f.size>5e5))}
const depth=p=>p.split('/').length;
async function findStart(type,list){
 const wanted=$('pmain').value.trim();
 if(wanted){const f=list.find(f=>f.path===wanted);if(!f)throw Error(`"${wanted}" is not in the project.`);return f}
 const source={Python:/\.py$/,C:/\.c$/,'C++':/\.(cpp|cc|cxx)$/,Java:/\.java$/}[type];
 const files=list.filter(f=>source.test(f.path)).sort((a,b)=>depth(a.path)-depth(b.path));
 if(!files.length)throw Error(`No ${type} files found. Check the project type.`);
 if(type==='Python'){const named=['main.py','app.py','__main__.py','run.py'];
  for(const n of named){const f=files.find(f=>f.path.split('/').pop()===n);if(f)return f}}
 const test=type==='Python'?/__name__\s*==\s*['"]__main__['"]/:type==='Java'?/static\s+(final\s+)?void\s+main\s*\(/:/\bmain\s*\(/;
 const found=[];
 for(const f of files.slice(0,300)){if(test.test(await f.read()))found.push(f);if(found.length>5)break}
 if(found.length===1)return found[0];
 if(files.length===1)return files[0];
 throw Error(`Type the start file in the box above. Possible choices:\n${(found.length?found:files).slice(0,6).map(f=>f.path).join('\n')}`)}
$('prun').onclick=async()=>{const out=$('pout'),type=$('ptype').value;
 if(!$('pdir').files.length&&!$('pfiles').files.length)return out.textContent='Choose a folder or files first.';
 $('prun').disabled=true;out.textContent='Running…';
 try{let list=await collect(type);
  const start=await findStart(type,list),root=type==='Python'?start.path.slice(0,start.path.lastIndexOf('/')+1):'';
  list=list.filter(f=>f.path.startsWith(root));
  if(list.length>200)throw Error(`${list.length} files is too many to send (the limit is 200). Choose a smaller folder.`);
  const files=[];let total=0;
  for(const f of list){const code=await f.read();total+=code.length;files.push({file:f.path.slice(root.length),code})}
  if(total>1e6)throw Error('The project is over 1 MB, too large to send.');
  const main=start.path.slice(root.length);let code=files.find(f=>f.file===main).code,extra=files.filter(f=>f.file!==main),options='';
  if(type==='C'||type==='C++')options=[...extra.filter(f=>(type==='C'?/\.c$/:/\.(cpp|cc|cxx)$/).test(f.file)).map(f=>f.file),'-I.','-Iinclude','-lm'].join('\n');
  if(type==='Java'){const pkg=code.match(/^\s*package\s+([\w.]+)/m),name=main.split('/').pop().slice(0,-5);
   code=`class Launcher{public static void main(String[] a)throws Exception{${pkg?pkg[1]+'.':''}${name}.main(a);}}`;
   extra=files.map(f=>({file:f.file.endsWith(name+'.java')&&!pkg?name+'.java':f.file,code:f.code}));
   options=extra.filter(f=>f.file.endsWith('.java')).map(f=>f.file).join('\n')}
  out.textContent=`Running ${start.path} with ${extra.length} other file(s)…`;
  out.textContent=`Start file: ${start.path}\n`+runReport(await runCode({lang:type,code,files:extra,options,stdin:$('stdin').value}))
 }catch(x){out.textContent=x.message}$('prun').disabled=false};
})();
