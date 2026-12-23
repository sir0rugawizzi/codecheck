(()=>{
const CM='https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/';
const area=$('code'),dark=matchMedia('(prefers-color-scheme: dark)').matches;
const cm=CodeMirror.fromTextArea(area,{lineNumbers:true,indentUnit:4,theme:dark?'material-darker':'default'});
Object.defineProperty(area,'value',{get:()=>cm.getValue(),set:v=>cm.setValue(v)});
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.async=false;s.onload=ok;s.onerror=()=>no(Error('Could not load '+src));document.head.append(s)});
script(CM+'addon/mode/simple.min.js').then(()=>Promise.all(['xml','javascript','css','htmlmixed','clike','python','php','go','rust','sql','ruby','shell','yaml'].map(m=>script(`${CM}mode/${m}/${m}.min.js`)))).then(mode);
function mode(){const m={JavaScript:'javascript',TypeScript:'text/typescript',JSON:'application/json',Python:'python',Java:'text/x-java',C:'text/x-csrc','C++':'text/x-c++src','C#':'text/x-csharp',PHP:'application/x-httpd-php',Go:'go',Rust:'rust',SQL:'sql',Ruby:'ruby',Shell:'shell',HTML:'htmlmixed',CSS:'css',XML:'xml',YAML:'yaml'};cm.setOption('mode',m[lang()]||null)}
$('lang').addEventListener('change',mode);let timer;cm.on('change',()=>{clearTimeout(timer);timer=setTimeout(mode,600)});
const say=t=>$('status').textContent=t;
let worker,cancel;
function job(op,code,L){
 if(cancel)cancel();
 worker||=new Worker('worker.js');
 return new Promise((ok,no)=>{
  const stop=()=>{worker.terminate();worker=null;cancel=null};
  cancel=()=>{stop();no(Error('Cancelled'))};
  worker.onmessage=({data})=>{cancel=null;data.err?no(Error(data.err)):ok(data.r)};
  worker.onerror=e=>{stop();no(Error(e.message||'Background task failed'))};
  worker.postMessage({op,code,L})})}
const more=document.createElement('button');more.textContent='Show more';more.hidden=true;$('list').after(more);
function render(errors){
 errors.sort((a,b)=>a[0]-b[0]);$('list').innerHTML='';let shown=0;
 (more.onclick=()=>{for(const[n,msg]of errors.slice(shown,shown+200)){const li=document.createElement('li');li.tabIndex=0;li.textContent=`Line ${n}: ${msg}`;
   li.onclick=li.onkeydown=()=>{cm.focus();cm.setSelection({line:n-1,ch:0},{line:n-1});cm.scrollIntoView(null,100)};$('list').append(li)}
  shown+=200;more.hidden=shown>=errors.length})()}
async function check(){const L=lang(),code=area.value;say('Checking…');
 const r=L==='XML'?{errors:findErrors(code,L),full:true}:await job('check',code,L);
 if(area.value!==code)return say('The code changed. Check again.');
 render(r.errors);say(`${L}: `+(r.errors.length?`${r.errors.length} problem(s) found`:r.full?'no syntax errors found':'no problems in the basic checks'))}
const guard=f=>async()=>{try{await f()}catch(x){say(x.message)}};
let before=null;
$('check').onclick=guard(check);
$('format').onclick=guard(async()=>{const code=area.value,L=lang();say('Formatting…');
 const out=await job('format',code,L);
 if(area.value!==code)return say('The code changed. Format again.');
 before=code;area.value=out;await check()});
$('undo').onclick=()=>{if(before!==null)area.value=before};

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
box.innerHTML=`<h2>Run a project (several files)</h2><p>Choose all the files together. Folders are not supported. Python starts at main.py and Java at class Main.</p>
<div class="row"><select id="ptype" aria-label="Project type"><option>C</option><option>C++</option><option>Java</option><option>Python</option></select><input type="file" id="pfiles" multiple aria-label="Project files"><button class="main" id="prun">Run project</button></div><pre id="pout" role="status"></pre>`;
$('preview').parentNode.append(box);
const G='/usr/local/gcc-9.2.0/',J='/usr/local/openjdk13/bin/';
const T={C:[G+'bin/gcc *.c -o app -lm','./app'],'C++':[G+'bin/g++ *.cpp -o app',`LD_LIBRARY_PATH=${G}lib64 ./app`],Java:[J+'javac *.java',J+'java Main'],Python:['','/usr/local/python-3.8.1/bin/python3 main.py']};
const enc=s=>{let b='';for(const x of new TextEncoder().encode(s))b+=String.fromCharCode(x);return btoa(b)};
const dec=s=>s?new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0))):'';
$('prun').onclick=async()=>{const out=$('pout'),files=[...$('pfiles').files];
 if(!files.length)return out.textContent='Choose your files first.';
 $('prun').disabled=true;out.textContent='Running…';
 try{if(!self.JSZip)await script('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
  const zip=new JSZip(),[compile,run]=T[$('ptype').value];
  for(const f of files)zip.file(f.name,await f.arrayBuffer());
  if(compile)zip.file('compile',compile);zip.file('run',run);
  const{token}=await api('/submissions?base64_encoded=true',{language_id:89,additional_files:await zip.generateAsync({type:'base64'}),stdin:enc($('stdin').value)});
  let d;for(let i=0;i<40;i++){await new Promise(f=>setTimeout(f,1000));d=await api(`/submissions/${token}?base64_encoded=true`);if(d.status.id>2)break}
  if(d.status.id<=2)throw Error('Timed out waiting for the server.');
  out.textContent=[d.status.description,dec(d.compile_output),dec(d.stdout),dec(d.stderr),dec(d.message)].filter(Boolean).join('\n')
 }catch(x){out.textContent=x.message}$('prun').disabled=false};
})();
