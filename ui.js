// Arranges the page into an editor and a tabbed side panel
(()=>{
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
const app=make('main','app'),left=make('div','card editor'),side=make('aside','card side'),tabs=make('div','tabs');
tabs.setAttribute('role','tablist');
const bar=$('lang').parentElement,code=$('code'),editor=document.querySelector('.CodeMirror');
const list=$('list'),more=list.nextElementSibling,run=$('run').closest('section'),project=$('prun').closest('section'),ai=$('ai').closest('details'),options=$('live').closest('.row');
const problems=make('div');problems.append(list,more);
const panels=[['Problems',problems],['Run',run],['Project',project],['AI check',ai]];
const show=i=>panels.forEach(([,p],n)=>{p.hidden=n!==i;tabs.children[n].setAttribute('aria-selected',n===i)});
side.append(tabs);
panels.forEach(([name,panel],i)=>{const t=make('button','',name);t.setAttribute('role','tab');t.onclick=()=>show(i);tabs.append(t);side.append(panel)});
const go=make('button','main','Run');go.onclick=()=>$('run').click();
$('format').after(go);bar.append($('save'));$('save').textContent='Download';$('undo').textContent='Undo';
left.append(bar,code,editor,options,$('status'));app.append(left,side);document.querySelector('header').after(app);
ai.open=true;$('run').addEventListener('click',()=>show(1));$('check').addEventListener('click',()=>show(0));
new MutationObserver(()=>{const t=$('status').textContent;$('status').className=/problem\(s\) found/.test(t)?'bad':/no (syntax errors|problems)/.test(t)?'ok':'';
 tabs.children[0].textContent=list.children.length?`Problems (${(t.match(/(\d+) problem/)||[,list.children.length])[1]})`:'Problems'}).observe($('status'),{childList:true,characterData:true,subtree:true});
show(0);editor.CodeMirror.refresh();
})();
