// Run code on free public services; preview HTML in a sandbox
(()=>{
const box=document.createElement('section');
box.innerHTML=`<h2>Compile and run</h2>
<p>Your code and input are sent to a public service (Wandbox, the Go or Rust Playground, or your own Judge0 server). Do not include passwords. Go and Rust do not accept program input.</p>
<div class="row"><select id="runlang" aria-label="Run as"><option value="">Same as language above</option></select><button class="main" id="run">Run</button></div>
<textarea id="stdin" style="height:70px" placeholder="Program input (optional)"></textarea>
<pre id="result" role="status"></pre><iframe id="preview" sandbox="allow-scripts" title="HTML preview" hidden style="width:100%;height:300px;background:#fff"></iframe>
<details><summary>Use your own Judge0 server</summary><div class="row"><input id="server" aria-label="Server address" placeholder="Server address (optional)"><input id="token" type="password" placeholder="Token (if needed)"></div></details>`;
document.getElementById('list').after(box);
const WB={JavaScript:'JavaScript',TypeScript:'TypeScript',Python:'Python',Java:'Java',C:'C','C++':'C++','C#':'C#',PHP:'PHP',SQL:'SQL',Ruby:'Ruby',Shell:'Bash script',Lua:'Lua'};
[...Object.keys(WB),'Go','Rust','Kotlin','Swift'].forEach(l=>$('runlang').add(new Option(l)));
async function send(service,url,options){
 let r;try{r=await fetch(url,{...options,signal:AbortSignal.timeout(90000)})}catch{throw Error(`Could not reach ${service}. Check your internet, or try again in a few minutes.`)}
 if(!r.ok)throw Error(`${service} is not working right now (error ${r.status}). Try again in a few minutes.`);
 return r.json()}
const json=body=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const enc=s=>{let b='';for(const x of new TextEncoder().encode(s))b+=String.fromCharCode(x);return btoa(b)};
const dec=s=>s?new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0))):'';
async function judge0(lang,code,stdin){
 const base=$('server').value.trim().replace(/\/$/,'');
 if(!base)throw Error(`No free service can run ${lang} right now. Add your own Judge0 server below.`);
 const h={'Content-Type':'application/json'};if($('token').value)h['X-Auth-Token']=$('token').value;
 const list=await send('your server',base+'/languages',{headers:h}),name=lang==='Shell'?'Bash':lang;
 const id=list.filter(l=>l.name.startsWith(name+' (')).sort((a,b)=>b.id-a.id)[0]?.id;
 if(!id)throw Error(`Your server cannot run ${lang}.`);
 const{token}=await send('your server',base+'/submissions?base64_encoded=true',{method:'POST',headers:h,body:JSON.stringify({language_id:id,source_code:enc(code),stdin:enc(stdin)})});
 for(let i=0;i<60;i++){await new Promise(f=>setTimeout(f,1000));
  const d=await send('your server',`${base}/submissions/${token}?base64_encoded=true`,{headers:h});
  if(d.status.id>2)return{status:d.status.description,compile:dec(d.compile_output),stdout:dec(d.stdout),stderr:dec(d.stderr)}}
 throw Error('Timed out waiting for your server.')}
let compilers;
async function wandbox(lang,code,stdin,files=[],options=''){
 compilers||=await send('Wandbox','https://wandbox.org/api/list.json');
 const compiler=compilers.find(c=>c.language===WB[lang]&&!c.name.includes('head'))?.name;
 if(!compiler)throw Error(`Wandbox cannot run ${lang} right now.`);
 if(lang==='Java'&&!files.length)code=code.replace(/\bpublic\s+(?=(final\s+)?class\b)/,'');
 const d=await send('Wandbox','https://wandbox.org/api/compile.json',json({compiler,code,stdin,codes:files,'compiler-option-raw':options}));
 return{status:d.signal||(d.status==='0'?'Finished':'Failed (exit '+d.status+')'),compile:d.compiler_error||d.compiler_output,stdout:d.program_output,stderr:d.program_error}}
async function runCode({lang,code,stdin='',files,options}){
 if($('server').value.trim()&&!files)return judge0(lang,code,stdin);
 if(lang==='Go'){const d=await send('the Go Playground','https://play.golang.org/compile',{method:'POST',body:new URLSearchParams({version:'2',body:code,withVet:'true'})});
  return{status:d.Errors?'Compile error':'Finished',compile:d.Errors,stdout:(d.Events||[]).filter(e=>e.Kind==='stdout').map(e=>e.Message).join(''),stderr:(d.Events||[]).filter(e=>e.Kind!=='stdout').map(e=>e.Message).join('')}}
 if(lang==='Rust'){const d=await send('the Rust Playground','https://play.rust-lang.org/execute',json({channel:'stable',mode:'debug',edition:'2021',crateType:'bin',tests:false,backtrace:false,code}));
  return{status:d.success?'Finished':'Failed',compile:'',stdout:d.stdout,stderr:d.stderr}}
 return WB[lang]?wandbox(lang,code,stdin,files,options):judge0(lang,code,stdin)}
const report=d=>[d.status,d.compile,d.stdout,d.stderr,/ModuleNotFoundError/.test(d.stderr)?'Tip: the free service only has Python’s built-in modules, so installed packages will not load.':''].filter(Boolean).join('\n');
self.runCode=runCode;self.runReport=report;
$('run').onclick=async()=>{
 const code=$('code').value,L=$('runlang').value||lang(),out=$('result');$('preview').hidden=true;
 if(!code.trim()){out.textContent='Paste some code first.';return}
 if(L==='HTML'){$('preview').hidden=false;$('preview').srcdoc=code;out.textContent='';return}
 $('run').disabled=true;out.textContent='Running…';
 try{out.textContent=report(await runCode({lang:L,code,stdin:$('stdin').value}))}catch(x){out.textContent=x.message}
 $('run').disabled=false};
})();
