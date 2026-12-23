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
 const re=L==='C'?/^C \(GCC/:/^C\+\+ \(GCC/;
 const id=(await api('/languages')).filter(l=>re.test(l.name)).sort((a,b)=>b.id-a.id)[0].id;
 const d=await submit({language_id:id,source_code:enc(code),compiler_options:'-fsyntax-only'});
 if(d.status.id!==6)return[];
 const text=dec(d.compile_output),found=[...text.matchAll(/^main\.\w+:(\d+):\d+: (?:fatal )?error: (.*)$/gm)].map(m=>[+m[1],m[2]]);
 return found.length?found:[[1,text.slice(0,300)]]}
async function check(manual){const L=lang(),code=area.value;say('Checking…');
 const real=manual===true&&$('cc').checked&&(L==='C'||L==='C++');
 const r=real?{errors:await compiler(code,L),full:true}:L==='XML'?{errors:findErrors(code,L),full:true}:await job({op:'check',code,L});
 if(area.value!==code||lang()!==L)return;
 render(r.errors);say(`${L}: `+(r.errors.length?`${r.errors.length} problem(s) found`:r.full?'no syntax errors found':'no problems in the basic checks')+(real?' by the compiler':r.reused?' (only changes re-parsed)':''))}
const guard=f=>async()=>{try{await f()}catch(x){say(x.message)}};
let before=null;
$('check').onclick=guard(()=>check(true));
$('format').onclick=guard(async()=>{const code=area.value,L=lang();say('Formatting…');
 let r=await job({op:'format',code,L});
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
async function submit(body){const{token}=await api('/submissions?base64_encoded=true',body);
 for(let i=0;i<60;i++){await new Promise(f=>setTimeout(f,1000));const d=await api(`/submissions/${token}?base64_encoded=true`);if(d.status.id>2)return d}
 throw Error('Timed out waiting for the server.')}

async function api(path,body){const headers={'Content-Type':'application/json'};if($('token').value)headers['X-Auth-Token']=$('token').value;
 const r=await fetch($('server').value.replace(/\/$/,'')+path,{method:body?'POST':'GET',headers,body:body&&JSON.stringify(body)});
 if(!r.ok)throw Error('Server error '+r.status);return r.json()}

$('ai').onclick=async()=>{const out=$('out');
 if(!$('model').value)return out.textContent='Load models first.';
 const parts=[];let text='',first=1;
 area.value.split('\n').forEach((s,i)=>{if(text&&text.length+s.length>30000){parts.push([first,text]);text='';first=i+1}text+=s+'\n'});parts.push([first,text]);
 $('ai').disabled=true;out.textContent='';
 try{for(const[i,[start,code]]of parts.entries()){
  const head=document.createTextNode(`\nPart ${i+1} of ${parts.length} (from line ${start})\n`);out.append(head);
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/${$('model').value}:generateContent`,{method:'POST',headers:{'x-goog-api-key':$('key').value.trim(),'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:`Find the errors in this ${lang()} code. It is one part of a larger file and starts at line ${start}, so do not report things only because they are defined or closed in another part. Give line numbers, problems and corrected lines.\n\n${code}`}]}]})});
  const d=await r.json();if(!r.ok)throw Error(d.error?.message||r.status);
  out.append(d.candidates?.[0]?.content?.parts?.map(p=>p.text).join('')||'No answer returned.')}}
 catch(x){out.append('\n'+x.message)}$('ai').disabled=false};

const box=document.createElement('section');
box.innerHTML=`<h2>Run a project</h2><p>Choose a folder, a .zip file or several files. Python starts at main.py. Java finds the class with main.</p>
<div class="row"><select id="ptype" aria-label="Project type"><option>C</option><option>C++</option><option>Java</option><option>Python</option></select>
<label>Folder <input type="file" id="pdir" webkitdirectory multiple></label><label>Files or zip <input type="file" id="pfiles" multiple></label><button class="main" id="prun">Run project</button></div><pre id="pout" role="status"></pre>`;
$('preview').parentNode.append(box);
for(const[a,b]of[['pdir','pfiles'],['pfiles','pdir']])$(a).onchange=()=>$(b).value='';
const G='/usr/local/gcc-9.2.0/',J='/usr/local/openjdk13/bin/';
const enc=s=>{let b='';for(const x of new TextEncoder().encode(s))b+=String.fromCharCode(x);return btoa(b)};
const dec=s=>s?new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0))):'';
async function collect(){
 const picked=[...$('pdir').files,...$('pfiles').files];let files=[];
 if(picked.length===1&&/\.zip$/i.test(picked[0].name)){const z=await JSZip.loadAsync(picked[0]);
  for(const f of Object.values(z.files))if(!f.dir)files.push([f.name,await f.async('uint8array')])}
 else for(const f of picked)files.push([f.webkitRelativePath||f.name,new Uint8Array(await f.arrayBuffer())]);
 files=files.filter(([p])=>!/(^|\/)(\.git|node_modules|__MACOSX|__pycache__)\//.test(p));
 const top=files[0]?.[0].split('/')[0]+'/';
 if(files.every(([p])=>p.startsWith(top)))files=files.map(([p,d])=>[p.slice(top.length),d]);
 return files}
function scripts(type,files){
 const all=(ext,cmd)=>`find . -name '*.${ext}' -print0 | xargs -0 sh -c '${cmd}' sh`;
 if(type==='C')return[all('c',`${G}bin/gcc -I. -Iinclude -o app "$@" -lm`),'./app'];
 if(type==='C++')return[all('cpp',`${G}bin/g++ -I. -Iinclude -o app "$@"`),`LD_LIBRARY_PATH=${G}lib64 ./app`];
 if(type==='Python'){if(!files.some(([p])=>p==='main.py'))throw Error('No main.py at the top of the project.');return['','/usr/local/python-3.8.1/bin/python3 main.py']}
 for(const[p,d]of files){if(!p.endsWith('.java'))continue;const s=new TextDecoder().decode(d);
  if(!/void\s+main\s*\(/.test(s))continue;const pkg=s.match(/^\s*package\s+([\w.]+)/m);
  return[`mkdir -p out && `+all('java',`${J}javac -d out "$@"`),`${J}java -cp out ${pkg?pkg[1]+'.':''}${p.split('/').pop().slice(0,-5)}`]}
 throw Error('No Java class with a main method was found.')}
$('prun').onclick=async()=>{const out=$('pout');
 if(!$('pdir').files.length&&!$('pfiles').files.length)return out.textContent='Choose a folder or files first.';
 $('prun').disabled=true;out.textContent='Running…';
 try{if(!self.JSZip)await script('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
  const files=await collect(),[compile,run]=scripts($('ptype').value,files),zip=new JSZip();
  for(const[p,d]of files)zip.file(p,d);
  if(compile)zip.file('compile',compile);zip.file('run',run);
  const d=await submit({language_id:89,additional_files:await zip.generateAsync({type:'base64',compression:'DEFLATE'}),stdin:enc($('stdin').value)});
  out.textContent=[d.status.description,dec(d.compile_output),dec(d.stdout),dec(d.stderr),dec(d.message)].filter(Boolean).join('\n')
 }catch(x){out.textContent=x.message}$('prun').disabled=false};
})();
