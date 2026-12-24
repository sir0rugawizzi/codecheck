const D='https://cdn.jsdelivr.net/npm/';
importScripts('app.js');
const GR={JavaScript:'javascript',TypeScript:'typescript',Python:'python',Java:'java',C:'c','C++':'cpp','C#':'c_sharp',PHP:'php',Go:'go',Rust:'rust',Shell:'bash',Kotlin:'kotlin',Swift:'swift'};
let parser;const grammars={},cache={};
const val=(o,k)=>typeof o[k]==='function'?o[k]():o[k];
function change(a,b){let s=0;const m=Math.min(a.length,b.length);while(s<m&&a[s]===b[s])s++;
 let x=a.length,y=b.length;while(x>s&&y>s&&a[x-1]===b[y-1]){x--;y--}
 const pos=(t,i)=>{let row=0,last=-1;for(let j=t.indexOf('\n');j>=0&&j<i;j=t.indexOf('\n',j+1)){row++;last=j}return{row,column:i-last-1}};
 return{startIndex:s,oldEndIndex:x,newEndIndex:y,startPosition:pos(a,s),oldEndPosition:pos(a,x),newEndPosition:pos(b,y)}}
async function parse(code,g){
 if(!parser){importScripts(D+'web-tree-sitter@0.20.8/tree-sitter.js');
  await TreeSitter.init({locateFile:()=>D+'web-tree-sitter@0.20.8/tree-sitter.wasm'});parser=new TreeSitter()}
 grammars[g]||=await TreeSitter.Language.load(D+'tree-sitter-wasms@0.1.11/out/tree-sitter-'+g+'.wasm');
 parser.setLanguage(grammars[g]);
 const old=cache[g];if(old&&old.code===code)return{tree:old.tree,reused:true};
 if(old)old.tree.edit(change(old.code,code));
 const tree=parser.parse(code,old&&old.tree);old&&old.tree.delete();cache[g]={code,tree};
 return{tree,reused:!!old}}
function walk(tree,visit){const c=tree.walk();let down=true;
 for(;;){if(down&&visit(val(c,'currentNode'))&&c.gotoFirstChild())continue;
  if(c.gotoNextSibling()){down=true;continue}
  if(!c.gotoParent())return;down=false}}
let prism;
async function ruby_parse(code){
 if(!prism){const{WASI}=await import(D+'@bjorn3/browser_wasi_shim@0.3.0/dist/index.js'),{parsePrism}=await import(D+'@ruby/prism@1.4.0/src/parsePrism.js');
  const wasi=new WASI([],[],[]),{instance}=await WebAssembly.instantiate(await(await fetch(D+'@ruby/prism@1.4.0/src/prism.wasm')).arrayBuffer(),{wasi_snapshot_preview1:wasi.wasiImport});
  wasi.initialize(instance);prism=c=>parsePrism(instance.exports,c)}
 return prism(code)}
let ruff;
async function check(code,L){
 let lenient=false;
 if(L==='Python')try{if(!ruff){const m=await import(D+'@astral-sh/ruff-wasm-web@0.15.0/ruff_wasm.js');await m.default();
    ruff=new m.Workspace({lint:{select:['E9','F63','F7','F82']}},m.PositionEncoding.Utf16)}
  let errors=ruff.check(code).map(d=>[d.start_location.row,d.message]);
  if(errors.length>1)errors=errors.filter(e=>!/found end of file/.test(e[1]));
  return{errors,full:true}}catch(x){lenient=true}
 if(L==='Ruby')try{const bytes=new TextEncoder().encode(code);return{full:true,errors:(await ruby_parse(code)).errors.map(e=>[new TextDecoder().decode(bytes.slice(0,e.location.startOffset)).split('\n').length,e.message])}}catch(x){}
 if(L==='Lua')try{importScripts(D+'luaparse@0.3.1/luaparse.js');
  try{luaparse.parse(code,{luaVersion:'5.3'});return{errors:[],full:true}}catch(x){if(!x.line)throw x;return{errors:[[x.line,x.message]],full:true}}}catch(x){}
 if(GR[L])try{const{tree,reused}=await parse(code,GR[L]),errors=[];
  walk(tree,n=>{if(errors.length>=5000)return false;const line=n.startPosition.row+1;
   if(val(n,'isMissing'))errors.push([line,`Missing "${n.type}"`]);
   else if(n.type==='ERROR'){errors.push([line,`Syntax error near "${n.text.slice(0,30).split('\n')[0]}"`]);return false}
   return val(n,'hasError')});
  if(L==='Python')errors.push(...findErrors(code,L).filter(x=>/tabs|print/.test(x[1])));
  let unsure=false;
  if(L==='C'||L==='C++'){const names=[...code.matchAll(/^\s*#\s*define\s+(\w+)/gm)].map(m=>m[1]),lines=code.split('\n');
   for(const e of errors){const s=lines[e[0]-1]||'';
    if(s.trim().startsWith('#')||/\b[A-Z][A-Z0-9_]{2,}\b/.test(s)||names.some(n=>s.includes(n))){e[1]+=' (may be a macro: confirm with the compiler)';unsure=true}}}
  return{errors,full:!lenient,reused,unsure}}catch(x){if(L==='JavaScript')importScripts(D+'acorn@8.11.3/dist/acorn.js')}
 return{errors:findErrors(code,L),full:L==='JSON'}}
const P={JavaScript:['babel','babel','estree'],TypeScript:['typescript','typescript','estree'],JSON:['json','babel','estree'],CSS:['css','postcss'],HTML:['html','html','babel','estree','postcss'],YAML:['yaml','yaml']};
const prettierBase=()=>importScripts(D+'prettier@3.3.3/standalone.js');
const wasm=async p=>{const m=await import(D+'@wasm-fmt/'+p);await m.default();return m};
let rust;
function ruby(code){let d=0,here=null;return code.split('\n').map(s=>{
 if(here){if(s.trim()===here)here=null;return s}
 const t=s.trim(),h=t.match(/<<[~-]?['"]?([A-Z_]+)/);
 const bare=t.replace(/(["'])(?:\\.|(?!\1).)*\1/g,'""').replace(/\s*#.*$/,'');
 if(/^(end\b|[}\])])/.test(bare))d--;
 const mid=/^(else|elsif|when|in|rescue|ensure)\b/.test(bare);
 const line=t?'  '.repeat(Math.max(0,d-(mid?1:0)))+t:'';
 if(/^(def|class|module|if|unless|while|until|for|case|begin)\b|^\w+\s*=\s*(if|unless|case|begin)\b|\bdo(\s*\|[^|]*\|)?$|[{\[(]$/.test(bare)&&!/\bend$/.test(bare)&&!/^def [\w.?!]+(\(.*\))?\s*=\s/.test(bare))d++;
 if(h)here=h[1];return line}).join('\n')}
const shape=async c=>JSON.stringify((await ruby_parse(c)).value,(k,v)=>/loc|nodeid/i.test(k)?undefined:typeof v==='bigint'?String(v):v);
async function run(code,L){
 if(P[L]){const[name,...plugins]=P[L];prettierBase();importScripts(...plugins.map(p=>D+`prettier@3.3.3/plugins/${p}.js`));
  return prettier.format(code,{parser:name,plugins:Object.values(prettierPlugins),tabWidth:L==='JSON'?2:4})}
 if(L==='PHP'){prettierBase();importScripts(D+'@prettier/plugin-php@0.22.4/standalone.js');
  return prettier.format(code,{parser:'php',plugins:[prettierPlugins.php],tabWidth:4})}
 if(L==='SQL'){importScripts(D+'sql-formatter@15.6.10/dist/sql-formatter.min.js');let error;
  for(const language of['mysql','plsql','postgresql','sql'])try{return sqlFormatter.format(code,{language,tabWidth:4})}catch(x){error=x}
  throw error}
 if(L==='Rust'){if(!rust){const{createFromBuffer}=await import(D+'@dprint/formatter@0.4.1/esm/mod.js');
   rust=createFromBuffer(await(await fetch(D+'@dprint/rustfmt@0.7.1/plugin.wasm')).arrayBuffer())}
  return rust.formatText({filePath:'a.rs',fileText:code})}
 const ext={C:'c','C++':'cpp','C#':'cs',Java:'java'}[L];
 if(ext)return(await wasm('clang-format@23.1.7/clang-format-web.js')).format(code,'a.'+ext,'{BasedOnStyle: LLVM, IndentWidth: 4}');
 if(L==='Python')return(await wasm('ruff_fmt@0.15.0/ruff_fmt_web.js')).format(code,'a.py');
 if(L==='Go')return(await wasm('gofmt@0.6.0/gofmt_web.js')).format(code);
 if(L==='Shell')return(await wasm('shfmt@0.2.0/shfmt_web.js')).format(code,'a.sh');
 if(L==='Lua')return(await wasm('lua_fmt@0.1.0/lua_fmt.js')).format(code,'a.lua');
 if(L==='Dart')return(await wasm('dart_fmt@0.1.0/dart_fmt.js')).format(code,'a.dart');
 if(L==='Ruby'){const out=ruby(code);if(await shape(code)!==await shape(out))throw Error('Formatting could change what this Ruby code does, so it was left unchanged.');return out}
 return reindent(code,L)}
async function pretty(code,L,force){
 const before=(await check(code,L)).errors;
 if(before.length&&!force)return{blocked:before};
 const out=await run(code,L);
 if((await check(out,L)).errors.length>before.length)throw Error('Formatting would add errors, so your code was left unchanged.');
 return{out}}
function reindentPython(code){
 const lines=code.split('\n'),out=[],stack=[{at:0,cls:false}];let depth=0,quote='',cont=false,delta=0,opener=null,head=null;
 for(const raw of lines){
  const text=raw.replace(/^[ \t]*/,''),n=raw.slice(0,raw.length-text.length).replace(/\t/g,'        ').length;
  const inString=!!quote,starts=!inString&&!depth&&!cont,real=starts&&text&&text[0]!=='#';
  if(real){
   if(opener){stack.push({at:n,cls:opener.cls,forced:n<=opener.at});opener=null}
   else{
    while(stack.length>1&&stack[stack.length-1].forced&&/^(def |async def |class |@)/.test(text)&&n<=stack[stack.length-1].at)stack.pop();
    if(n<stack[stack.length-1].at){
     let k=stack.map(f=>f.at).lastIndexOf(n);
     if(k<0&&/^(@|(async )?def \w+\(\s*(self|cls)\b)/.test(text))k=stack.map(f=>f.cls).lastIndexOf(true);
     if(k<0)stack.forEach((f,i)=>{if(k<0||Math.abs(f.at-n)<=Math.abs(stack[k].at-n))k=i});
     stack.length=k+1}}
   delta=(stack.length-1)*4-n;head={cls:/^class\b/.test(text),at:n}}
  out.push(inString?raw:text?' '.repeat(Math.max(0,real?(stack.length-1)*4:n+delta))+text:'');
  let bare='';
  for(let i=0;i<text.length;i++){const c=text[i];
   if(quote){if(c==='\\')i++;else if(text.startsWith(quote,i)){i+=quote.length-1;quote=''}continue}
   if(c==='#')break;
   if(c==='"'||c==="'"){quote=text.startsWith(c+c+c,i)?c+c+c:c;i+=quote.length-1;bare+='s';continue}
   if('([{'.includes(c))depth++;else if(')]}'.includes(c))depth=Math.max(0,depth-1);
   bare+=c}
  if(quote.length===1&&!text.endsWith('\\'))quote='';
  cont=!quote&&text.endsWith('\\');
  if(head&&!depth&&!quote&&!cont&&bare.trim()){if(bare.trim().endsWith(':'))opener=head}}
 return out.join('\n')}
async function repair(code){
 const before=(await check(code,'Python')).errors,out=reindentPython(code),after=(await check(out,'Python')).errors;
 if(out===code||after.length>=before.length)throw Error('The indentation could not be repaired automatically. Fix the listed lines by hand.');
 const was=code.split('\n');return{out,left:after.length,changed:out.split('\n').reduce((a,l,i)=>(l.trim()&&l!==was[i]&&a.push(i+1),a),[])}}
let queue=Promise.resolve();
onmessage=({data:{id,op,code,L,force}})=>{queue=queue.then(async()=>{
 try{postMessage({id,r:await(op==='check'?check(code,L):op==='repair'?repair(code):pretty(code,L,force))})}catch(x){postMessage({id,err:String(x.message||x)})}})};
