const D='https://cdn.jsdelivr.net/npm/';
importScripts('app.js');
const GR={JavaScript:'javascript',TypeScript:'typescript',Python:'python',Java:'java',C:'c','C++':'cpp','C#':'c_sharp',PHP:'php',Go:'go',Rust:'rust',Ruby:'ruby',Shell:'bash'};
let parser;const grammars={};
const val=(o,k)=>typeof o[k]==='function'?o[k]():o[k];
async function treeErrors(code,g){
 if(!parser){importScripts(D+'web-tree-sitter@0.20.8/tree-sitter.js');
  await TreeSitter.init({locateFile:()=>D+'web-tree-sitter@0.20.8/tree-sitter.wasm'});parser=new TreeSitter()}
 grammars[g]||=await TreeSitter.Language.load(D+'tree-sitter-wasms@0.1.11/out/tree-sitter-'+g+'.wasm');
 parser.setLanguage(grammars[g]);
 const tree=parser.parse(code),c=tree.walk(),e=[];let down=true;
 while(e.length<5000){
  if(down){const n=val(c,'currentNode'),line=n.startPosition.row+1,bad=n.type==='ERROR';
   if(val(n,'isMissing'))e.push([line,`Missing "${n.type}"`]);
   else if(bad)e.push([line,`Syntax error near "${n.text.slice(0,30).split('\n')[0]}"`]);
   if(!bad&&val(n,'hasError')&&c.gotoFirstChild())continue}
  if(c.gotoNextSibling()){down=true;continue}
  if(!c.gotoParent())break;down=false}
 tree.delete();return e}
async function check(code,L){
 if(GR[L])try{const errors=await treeErrors(code,GR[L]);
  if(L==='Python')errors.push(...findErrors(code,L).filter(x=>/tabs|print/.test(x[1])));
  return{errors,full:true}}catch(x){if(L==='JavaScript')importScripts(D+'acorn@8.11.3/dist/acorn.js')}
 return{errors:findErrors(code,L),full:L==='JSON'}}
const P={JavaScript:['babel','babel','estree'],TypeScript:['typescript','typescript','estree'],JSON:['json','babel','estree'],CSS:['css','postcss'],HTML:['html','html','babel','estree','postcss'],YAML:['yaml','yaml']};
const wasm=async p=>{const m=await import(D+'@wasm-fmt/'+p);await m.default();return m};
async function format(code,L){
 if(P[L]){const[parserName,...plugins]=P[L];
  importScripts(D+'prettier@3.3.3/standalone.js',...plugins.map(p=>D+`prettier@3.3.3/plugins/${p}.js`));
  return prettier.format(code,{parser:parserName,plugins:Object.values(prettierPlugins),tabWidth:L==='JSON'?2:4})}
 const ext={C:'c','C++':'cpp','C#':'cs',Java:'java'}[L];
 if(ext)return(await wasm('clang-format@23.1.7/clang-format-web.js')).format(code,'a.'+ext,'{BasedOnStyle: LLVM, IndentWidth: 4}');
 if(L==='Python')return(await wasm('ruff_fmt@0.17.7/ruff_fmt_web.js')).format(code,'a.py');
 if(L==='Go')return(await wasm('gofmt@0.8.0/gofmt_web.js')).format(code);
 return reindent(code,L)}
onmessage=async({data:{op,code,L}})=>{try{postMessage({r:await(op==='check'?check:format)(code,L)})}catch(x){postMessage({err:String(x.message||x)})}};
