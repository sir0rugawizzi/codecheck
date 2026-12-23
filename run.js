// Compile and run through a Judge0 server; preview HTML in a sandbox
(()=>{
const box=document.createElement('section');
box.innerHTML=`<h2>Compile and run</h2>
<p>Your code and input are sent to the server below. Do not include passwords. Java code must use a class named Main.</p>
<div class="row"><select id="runlang" aria-label="Run as"><option value="">Same as language above</option></select>
<button class="main" id="run">Run</button></div>
<textarea id="stdin" style="height:70px" placeholder="Program input (optional)"></textarea>
<pre id="result" role="status"></pre><iframe id="preview" sandbox="allow-scripts" title="HTML preview" hidden style="width:100%;height:300px;background:#fff"></iframe>
<details><summary>Server settings</summary><div class="row"><input id="server" value="https://ce.judge0.com" aria-label="Server address"><input id="token" type="password" placeholder="Token (only if your server needs one)"></div></details>`;
document.getElementById('list').after(box);
const names={JavaScript:/^JavaScript/,TypeScript:/^TypeScript/,Python:/^Python \(3/,Java:/^Java \(/,C:/^C \(GCC/,'C++':/^C\+\+ \(GCC/,'C#':/^C# /,PHP:/^PHP/,Go:/^Go /,Rust:/^Rust/,SQL:/^SQL/,Ruby:/^Ruby/,Shell:/^Bash/,Lua:/^Lua/,Kotlin:/^Kotlin/,Swift:/^Swift/};
const enc=s=>{let b='';for(const x of new TextEncoder().encode(s))b+=String.fromCharCode(x);return btoa(b)};
const dec=s=>s?new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0))):'';
let list=[];
async function api(path,body){
 const headers={'Content-Type':'application/json'};if($('token').value)headers['X-Auth-Token']=$('token').value;
 const r=await fetch($('server').value.replace(/\/$/,'')+path,{method:body?'POST':'GET',headers,body:body&&JSON.stringify(body)});
 if(!r.ok)throw Error(r.status===429?'The server is busy. Wait a minute and try again.':'Server error '+r.status);
 return r.json()}
async function load(){if(list.length)return;
 list=await api('/languages');list.forEach(l=>$('runlang').add(new Option(l.name,l.id)))}
load().catch(()=>{});
$('run').onclick=async()=>{
 const code=$('code').value,L=lang(),out=$('result');$('preview').hidden=true;
 if(!code.trim()){out.textContent='Paste some code first.';return}
 if(L==='HTML'&&!$('runlang').value){$('preview').hidden=false;$('preview').srcdoc=code;out.textContent='';return}
 $('run').disabled=true;out.textContent='Running\u2026';
 try{await load();
  const id=+$('runlang').value||list.filter(l=>names[L]?.test(l.name)).sort((a,b)=>b.id-a.id)[0]?.id;
  if(!id)throw Error('Pick a language in the "Same as language above" list.');
  const {token}=await api('/submissions?base64_encoded=true',{language_id:id,source_code:enc(code),stdin:enc($('stdin').value)});
  let d;
  for(let i=0;i<40;i++){await new Promise(f=>setTimeout(f,1000));
   d=await api(`/submissions/${token}?base64_encoded=true`);if(d.status.id>2)break}
  if(d.status.id<=2)throw Error('Timed out waiting for the server.');
  out.textContent=[d.status.description,dec(d.compile_output),dec(d.stdout),dec(d.stderr),dec(d.message),d.time?`Time: ${d.time}s`:''].filter(Boolean).join('\n')
 }catch(x){out.textContent=x.message}
 $('run').disabled=false};
})();
