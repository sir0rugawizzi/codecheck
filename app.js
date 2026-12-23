const $=id=>document.getElementById(id);
const LANGS=['Auto','JavaScript','TypeScript','Python','Java','C','C++','C#','PHP','Go','Rust','SQL','Ruby','Shell','HTML','CSS','JSON','XML','YAML','Lua','Kotlin','Swift','Dart','Other'];
if(self.document)LANGS.forEach(l=>$('lang').add(new Option(l)));
function detect(c){const t=c.trim();
 if(/^[\[{]/.test(t)&&/^[\[{]\s*["\[{\]}]/.test(t))return'JSON';
 if(/^<\?xml/.test(t))return'XML';if(/^<\?php/.test(t))return'PHP';if(/^</.test(t))return'HTML';
 if(/^#!.*sh/.test(t))return'Shell';if(/#include/.test(t))return/std::|iostream/.test(t)?'C++':'C';
 if(/^\s*(def |import \w+$|from \w+ import)/m.test(t))return'Python';
 if(/\bpublic (static )?class\b|System\.out/.test(t))return'Java';
 if(/^using System/m.test(t))return'C#';if(/^package main/m.test(t))return'Go';if(/\bfn \w+\(/.test(t))return'Rust';
 if(/^\s*(select|insert|update|create|delete)\b/i.test(t))return'SQL';
 if(/\b(const|let|function)\b|=>/.test(t))return'JavaScript';
 if(/^[.#\w-]+[^{}\n]*\{\s*[\w-]+:/.test(t))return'CSS';return'Other'}
const lang=()=>$('lang').value==='Auto'?detect($('code').value):$('lang').value;

// Walks the code, skipping strings and comments, and tracks brackets
function scan(code,L){
 const hash=['Python','Ruby','Shell','PHP','YAML'].includes(L);
 const slash=!['Python','Ruby','Shell','SQL','YAML'].includes(L);
 const lines=code.split('\n'),snaps={v:[]},errors=[],stack=[],info=[];let mode=null,start=0;
 const pair={')':'(',']':'[','}':'{'};
 lines.forEach((s,n)=>{
  const row={inside:!!mode,stack:snaps.v.length===stack.length&&snaps.v[stack.length-1]===stack[stack.length-1]?snaps.v:(snaps.v=stack.slice()),bare:''};info.push(row);
  for(let i=0;i<s.length;i++){const c=s[i],two=c+s[i+1];
   if(mode){
    if(mode.esc&&c==='\\'){i++;continue}
    if(s.startsWith(mode.end,i)){i+=mode.end.length-1;mode=null}continue}
   if((slash&&two==='//')||(L==='SQL'&&two==='--')||(hash&&c==='#'&&(L!=='Shell'||!i||/\s/.test(s[i-1]))))break;
   if(two==='/*'&&(slash||L==='SQL')){mode={end:'*/',comment:1};start=n;i++;continue}
   if(c==='"'||c==="'"||c==='`'){
    if(c==="'"&&L==='Rust'&&!/^'(\\.[^']*|[^\\'])'/.test(s.slice(i)))continue;
    if(c==="'"&&(L==='C++'||L==='C')&&/\d/.test(s[i-1]||''))continue;
    const triple=L==='Python'&&s.startsWith(c+c+c,i);
    const multi=triple||c==='`'||['PHP','SQL','Shell','Ruby','Rust','YAML'].includes(L)||(L==='C#'&&s[i-1]==='@');
    mode={end:triple?c+c+c:c,esc:!(L==='Go'&&c==='`'),multi};start=n;row.bare+='""';if(triple)i+=2;continue}
   row.bare+=c;
   if('([{'.includes(c))stack.push({c,line:n});
   else if(pair[c]){const o=stack.pop();
    if(!o)errors.push([n+1,`"${c}" has no opening bracket`]);
    else if(o.c!==pair[c])errors.push([n+1,`"${c}" does not match "${o.c}" on line ${o.line+1}`])}
  }
  if(mode&&!mode.comment&&!mode.multi&&!s.endsWith('\\')){errors.push([n+1,'Text is missing its closing quote']);mode=null}
  row.endsInside=!!mode;row.depth=stack.length});
 if(mode)errors.push([start+1,mode.comment?'Comment is never closed':'Text is never closed']);
 stack.forEach(o=>errors.push([o.line+1,`"${o.c}" is never closed`]));
 return{lines,errors,info}}

function htmlErrors(code){const e=[],st=[];
 const blank=m=>m.replace(/[^\n]/g,' ');
 const c=code.replace(/<!--[\s\S]*?-->/g,blank).replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi,(m,a,b,body,z)=>a+blank(body)+z);
 const voids='area base br col embed hr img input link meta source track wbr'.split(' ');
 const optional='p li dt dd tr td th option thead tbody html head body'.split(' ');
 let at=0,ln=1;
 for(const m of c.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g)){
  const [,close,raw,rest]=m,tag=raw.toLowerCase(),line=(()=>{for(;at<m.index;at++)if(c[at]==='\n')ln++;return ln})();
  if(voids.includes(tag)||rest.endsWith('/'))continue;
  if(!close){st.push({tag,line});continue}
  const i=st.map(x=>x.tag).lastIndexOf(tag);
  if(i<0)e.push([line,`</${tag}> has no opening tag`]);
  else st.splice(i).slice(1).forEach(x=>optional.includes(x.tag)||e.push([x.line,`<${x.tag}> is not closed`]))}
 st.forEach(x=>optional.includes(x.tag)||e.push([x.line,`<${x.tag}> is not closed`]));return e}

function findErrors(code,L){
 if(L==='JavaScript'){try{acorn.parse(code,{ecmaVersion:'latest',sourceType:'module',allowHashBang:true});return[]}
  catch(x){return[[x.loc?x.loc.line:1,x.message]]}}
 if(L==='JSON'){try{JSON.parse(code);return[]}catch(x){
  const a=x.message.match(/line (\d+)/),p=x.message.match(/position (\d+)/);
  return[[a?+a[1]:p?code.slice(0,+p[1]).split('\n').length:1,x.message]]}}
 if(L==='XML'){const p=new DOMParser().parseFromString(code,'application/xml').querySelector('parsererror');
  if(!p)return[];const m=p.textContent.match(/line (\d+)/i);return[[m?+m[1]:1,p.textContent.slice(0,200)]]}
 if(L==='HTML')return htmlErrors(code);
 if(L==='YAML')return code.split('\n').flatMap((s,i)=>/^ *\t/.test(s)?[[i+1,'YAML does not allow tabs for indentation']]:[]);
 const r=scan(code,L),e=r.errors;
 if(L==='Python')r.lines.forEach((s,i)=>{const {bare,inside,depth}=r.info[i];if(inside)return;
  if(/^(\t+ | +\t)/.test(s))e.push([i+1,'Indentation mixes tabs and spaces']);
  if(/^\s*(if|elif|else|for|while|def|class|try|except|finally|with)\b/.test(bare)&&!depth&&!bare.includes(':')&&!bare.trim().endsWith('\\'))e.push([i+1,'Missing ":" at the end of this line']);
  if(/^\s*print\s+["\w]/.test(bare))e.push([i+1,'print needs parentheses in Python 3'])});
 return e}

function reindent(code,L){
 const r=scan(code,L);
 const braces=['TypeScript','Java','C','C++','C#','PHP','Go','Rust','Kotlin','Swift','Dart','Other'].includes(L)&&code.includes('{')&&!code.includes('?>');
 const unit=L==='Go'?'\t':'    ';let prev='';
 const spaces=/^ /m.test(code);
 return r.lines.map((s,i)=>{const row=r.info[i];if(row.inside)return s;
  let t=row.endsInside?s:s.trimEnd();
  if(!braces)return L==='Python'&&!spaces?t.replace(/^\t+/,m=>'    '.repeat(m.length)):t;
  t=t.trimStart();if(!t)return'';
  const st=row.stack.slice(),lead=(t.match(/^[)\]}\s]+/)||[''])[0].replace(/\s/g,'').length;
  st.splice(st.length-lead,lead);
  let level=new Set(st.map(x=>x.line)).size;
  const top=row.stack[row.stack.length-1],label=/^(case\b.*|default\s*):/.test(t);
  if(top){if(label)top.sw=true;else if(top.sw&&!lead)level++}
  if(/^((else )?if\s*\(.*\)|(for|while)\s*\(.*\)|else)$/.test(prev)&&!t.startsWith('{'))level++;
  prev=row.bare.trim();
  if(/^C/.test(L)&&t.startsWith('#'))return t;
  return unit.repeat(level)+t}).join('\n')}

function format(code,L){
 const o={indent_size:4,preserve_newlines:true,max_preserve_newlines:2};
 if(L==='JavaScript')return js_beautify(code,o);
 if(L==='JSON'){JSON.parse(code);return js_beautify(code,{indent_size:2})}
 if(L==='CSS')return css_beautify(code,o);
 if(L==='HTML')return html_beautify(code,o);
 return reindent(code,L)}

function show(){const L=lang(),e=findErrors($('code').value,L).sort((a,b)=>a[0]-b[0]);
 $('list').innerHTML='';
 e.forEach(([n,msg])=>{const li=document.createElement('li');li.textContent=`Line ${n}: ${msg}`;li.tabIndex=0;
  li.onclick=li.onkeydown=()=>{const ls=$('code').value.split('\n'),a=ls.slice(0,n-1).join('\n').length+(n>1);
   $('code').focus();$('code').setSelectionRange(a,a+(ls[n-1]||'').length);$('code').scrollTop=(n-4)*21};
  $('list').append(li)});
 const full=['JavaScript','JSON','XML'].includes(L);
 $('status').textContent=`${L}: `+(e.length?`${e.length} problem(s) found`:full?'no syntax errors':'no problems in the basic checks. This is not a full compile; use the AI check or a compiler.')}
if(self.document){
let before=null;
$('check').onclick=()=>{try{show()}catch(x){$('status').textContent='Could not check: '+x.message}};
$('format').onclick=()=>{try{const v=$('code').value;$('code').value=format(v,lang());before=v;show()}
 catch(x){$('status').textContent='Could not format: '+x.message}};
$('undo').onclick=()=>{if(before!==null)$('code').value=before};
$('copy').onclick=()=>navigator.clipboard.writeText($('code').value).then(()=>$('status').textContent='Copied');
$('file').onchange=async e=>{const f=e.target.files[0];if(f){$('code').value=await f.text();$('lang').value='Auto'}};

const API='https://generativelanguage.googleapis.com/v1beta/';
try{$('key').value=localStorage.getItem('key')||'';$('remember').checked=!!$('key').value}catch{}
async function call(path,body){
 const r=await fetch(API+path,{method:body?'POST':'GET',headers:{'x-goog-api-key':$('key').value.trim(),'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(d.error?.message||r.status);return d}
$('load').onclick=async()=>{try{
 const d=await call('models?pageSize=200');$('model').innerHTML='';
 d.models.filter(m=>m.supportedGenerationMethods?.includes('generateContent')&&/flash/.test(m.name)).reverse().forEach(m=>$('model').add(new Option(m.displayName,m.name)));
 try{$('remember').checked?localStorage.setItem('key',$('key').value):localStorage.removeItem('key')}catch{}
 $('out').textContent='Choose a model, then Ask AI.'}catch(x){$('out').textContent=x.message}};
$('ai').onclick=async()=>{if(!$('model').value){$('out').textContent='Load models first.';return}
 $('out').textContent='Checking…';try{
 const d=await call($('model').value+':generateContent',{contents:[{parts:[{text:`Find the errors in this ${lang()} code. For each give the line number, the problem and the fix. Then give the corrected, formatted code.\n\n${$('code').value}`}]}]});
 $('out').textContent=d.candidates?.[0]?.content?.parts?.map(p=>p.text).join('')||'No answer returned.'}catch(x){$('out').textContent=x.message}};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
}
