import {lessons} from './lessons.js';
import {deepLessons} from './deep-lessons.js';
const $=id=>document.getElementById(id),view=$('view');
let cloud,user=null,records={},last=1,unsub=[],authInitialized=false,screen='home',active=1,historyStop=null,studyDays=0,finalRecord=null,searchTerm='';
const status=t=>$('status').textContent=t;
function el(tag,text,parent,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;if(parent)parent.append(n);return n}
function button(text,parent,fn){const b=el('button',text,parent);b.onclick=fn;return b}
function optionReason(q,index){
  if(q.optionExplanations?.[index])return q.optionExplanations[index];
  if(index===q.correct)return q.explanation;
  return '此選項不符合題目條件。應回到題幹要求與來源資料核對；正確觀念是：'+q.explanation;
}
function renderQuestionReview(q,selected,parent,number){
  const details=el('details',null,parent,'quiz-review');
  el('summary','第 '+number+' 題｜'+(selected===q.correct?'答對':'答錯')+'｜正確答案：'+q.options[q.correct],details);
  q.options.forEach((option,index)=>{
    const line=el('p',null,details);
    line.textContent=(index===q.correct?'✓ 正確｜':'○ 選項｜')+option+'：'+optionReason(q,index);
    if(selected===index)line.classList.add(index===q.correct?'good':'bad');
  });
}
function stats(){const passed=Object.values(records).filter(r=>r.passed).length;$('bar').value=passed;$('stats').textContent='已通過 '+passed+' / 28 堂 · '+Math.round(passed/28*100)+'%';}
function stopHistory(){if(historyStop){historyStop();historyStop=null}} function home(){stopHistory();screen='home';view.replaceChildren();el('h2','我的學習儀表板 · 2.0',view);const scored=Object.values(records).filter(r=>Number.isFinite(r.score));const metrics=el('div',null,view,'grid');for(const [label,value] of [['已通過',Object.values(records).filter(r=>r.passed).length+' / 28'],['平均最近成績',scored.length?Math.round(scored.reduce((s,r)=>s+r.score,0)/scored.length)+' 分':'尚無'],['累積錯題',Object.values(records).reduce((s,r)=>s+(r.wrongBank||r.wrong||[]).length,0)+' 題'],['學習天數',studyDays+' 天'],['結業最高成績',finalRecord?finalRecord.bestScore.toFixed(1)+' 分':'尚無'],['收藏',Object.values(records).filter(r=>r.favorite).length+' 堂']]){const card=el('section',null,metrics);el('small',label,card);el('h2',value,card)}const tools=el('nav',null,view);button('綜合結業測驗',tools,finalExam);button('結業證書',tools,certificate);button('歷史成績',tools,()=>history());button('我的筆記',tools,notes);button('收藏教材',tools,favorites);el('h2','課程目錄',view);const search=el('input',null,view);search.type='search';search.placeholder='搜尋課程、觀念或提示詞';search.setAttribute('aria-label','搜尋課程');const g=el('div',null,view,'grid');for(const l of lessons){const b=button('',g,()=>lesson(l.day));b.className='lesson';el('small','DAY '+String(l.day).padStart(2,'0')+(records[l.day]?.passed?' · 已通過':''),b);el('span',l.title,b);if(Number.isFinite(records[l.day]?.score))el('small','最近成績 '+records[l.day].score+' 分',b);b.dataset.search=[l.title,l.theory,l.prompt,l.steps,l.homework,l.day,JSON.stringify(deepLessons[l.day]||'')].join(' ').toLowerCase()}search.value=searchTerm;search.oninput=()=>{searchTerm=search.value;for(const b of g.children)b.hidden=!b.dataset.search.includes(searchTerm.trim().toLowerCase())};search.oninput()}
function lesson(day,remember=true){stopHistory();const l=lessons[day-1];if(!l)return;screen='lesson';active=day;last=day;view.replaceChildren();el('h2','第 '+day+' 天｜'+l.title,view);const nav=el('nav',null,view);button('上一課',nav,()=>lesson(day-1)).disabled=day===1;button('下一課',nav,()=>lesson(day+1)).disabled=day===28;const link=el('a','開啟官方工具',view);link.href=l.url;link.target='_blank';link.rel='noopener noreferrer';if(deepLessons[day])renderDeep(day,view);else for(const [title,body] of [['觀念教學',l.theory],['操作練習',l.steps],['提示詞範例',l.prompt],['實作作業',l.homework]]){const s=el('section',null,view);el('h3',title,s);el('p',body,s).style.whiteSpace='pre-wrap';if(title==='提示詞範例')button('複製提示詞',s,async()=>{try{await navigator.clipboard.writeText(body);status('提示詞已複製')}catch{status('複製失敗，請手動選取文字')}})}
const personal=el('section',null,view);el('h3','個人筆記與收藏',personal);const note=el('textarea',null,personal);note.rows=5;note.value=records[day]?.note||'';note.placeholder='記下你的學習心得';note.setAttribute('aria-label','個人筆記');const save=button('儲存筆記',personal,async()=>{if(!user)return status('請先登入');try{await cloud.saveNote(user.uid,day,note.value);status('筆記已同步')}catch(e){status('筆記儲存失敗：'+e.message)}});let favorite=!!records[day]?.favorite;const fav=button(favorite?'取消收藏':'收藏本課',personal,async()=>{if(!user)return status('請先登入');fav.disabled=true;try{await cloud.saveFavorite(user.uid,day,!favorite);favorite=!favorite;fav.textContent=favorite?'取消收藏':'收藏本課';status('收藏已同步')}catch(e){status(e.message)}finally{fav.disabled=false}});button('本課歷史成績',personal,()=>history(day));const form=el('form',null,view);el('h3','課後測驗（80 分合格）',form);l.quiz.forEach((q,i)=>{const f=el('fieldset',null,form);el('legend',(i+1)+'. '+q.question,f);q.options.forEach((o,j)=>{const label=el('label',null,f);const input=el('input',null,label);input.type='radio';input.name='q'+i;input.value=j;input.required=true;label.append(document.createTextNode(o))})});const submit=el('button','提交測驗',form);submit.type='submit';const result=el('section',null,view);result.hidden=true;form.onsubmit=async e=>{e.preventDefault();const data=new FormData(form),answers=l.quiz.map((q,i)=>Number(data.get('q'+i))),wrong=answers.flatMap((a,i)=>a===l.quiz[i].correct?[]:[i]),score=(5-wrong.length)*20;const record={score,passed:score>=80||!!records[day]?.passed,wrong,answers};records[day]={...records[day],...record,wrongBank:[...new Set([...(records[day]?.wrongBank||records[day]?.wrong||[]),...wrong])]};stats();result.hidden=false;result.replaceChildren();el('h3',score+' 分｜'+(score>=80?'本次通過':'請再複習'),result);l.quiz.forEach((q,i)=>{renderQuestionReview(q,answers[i],result,i+1)});if(user&&cloud){submit.disabled=true;try{await cloud.saveProgress(user.uid,day,record);status('成績已同步')}catch(err){status('同步失敗：'+err.message)}finally{submit.disabled=false}}else status('訪客成績僅保留於本次頁面，登入後再作答可同步。');};if(remember&&user&&cloud)Promise.all([cloud.savePosition(user.uid,day),cloud.markStudy(user.uid)]).catch(e=>status('學習紀錄儲存失敗：'+e.message));}
function review(){stopHistory();screen='review';view.replaceChildren();el('h2','累積錯題銀行',view);let count=0;for(const l of lessons){for(const i of records[l.day]?.wrongBank||records[l.day]?.wrong||[]){const q=l.quiz[i];if(!q)continue;count++;const s=el('section',null,view);el('h3','Day '+l.day+'｜'+q.question,s);el('p','正確答案：'+q.options[q.correct],s);renderQuestionReview(q,-1,s,i+1);button('重讀本課',s,()=>lesson(l.day))}}if(!count)el('p','目前沒有錯題紀錄。',view)}
function finalExam(){stopHistory();screen='final';view.replaceChildren();el('h2','綜合結業測驗',view);el('p','28題，每日課程抽取一題，80分合格。本測驗不影響每日成績；登入後保存結業成績。',view);const qs=lessons.map((l,i)=>({day:l.day,...l.quiz[(i*2+1)%5]}));const form=el('form',null,view);qs.forEach((q,i)=>{const f=el('fieldset',null,form);el('legend',(i+1)+'. '+q.question,f);q.options.forEach((o,j)=>{const label=el('label',null,f),input=el('input',null,label);input.type='radio';input.name='final'+i;input.value=j;input.required=true;label.append(document.createTextNode(o))})});const b=el('button','提交結業測驗',form);b.type='submit';const result=el('section',null,view);result.hidden=true;form.onsubmit=async e=>{e.preventDefault();const data=new FormData(form);const correct=qs.filter((q,i)=>Number(data.get('final'+i))===q.correct).length;const score=correct/qs.length*100;result.hidden=false;result.replaceChildren();el('h3',score.toFixed(1)+' 分｜'+(score>=80?'通過':'請再複習'),result);el('p','答對 '+correct+' / '+qs.length+' 題',result);qs.forEach((q,i)=>{renderQuestionReview(q,Number(data.get('final'+i)),result,i+1)});if(user){b.disabled=true;try{await cloud.saveFinal(user.uid,{score,correct,total:qs.length,answers:qs.map((q,i)=>Number(data.get('final'+i)))});await cloud.markStudy(user.uid);status('結業成績已同步')}catch(e){status('結業儲存失敗：'+e.message)}finally{b.disabled=false}}else status('訪客結業成績不儲存');}}
function certificate(){stopHistory();screen='certificate';view.replaceChildren();el('h2','結業證書',view);if(!user||!finalRecord?.passed||lessons.some(l=>!records[l.day]?.passed)){el('p','領取條件：登入、28堂每日測驗全部通過、結業測驗達80分。',view);return}const s=el('section',null,view,'certificate');el('h2','AI 智慧學習學院｜自主學習結業證明',s);el('h3',user.displayName||user.email||'學員',s);el('p','已通過28堂課程及綜合結業測驗。',s);el('p','結業最高成績：'+finalRecord.bestScore.toFixed(1)+' 分',s);el('p','本證明為自主學習紀錄，非官方或專業資格認證。',s);button('列印／另存PDF',view,()=>window.print())}
function notes(){stopHistory();screen='notes';view.replaceChildren();el('h2','我的筆記',view);for(const l of lessons){if(records[l.day]?.note){const s=el('section',null,view);el('h3',l.title,s);el('pre',records[l.day].note,s);button('編輯筆記',s,()=>lesson(l.day))}}if(!Object.values(records).some(r=>r.note))el('p','尚無筆記，請進入課程新增。',view)}
function favorites(){stopHistory();screen='favorites';view.replaceChildren();el('h2','收藏教材',view);for(const l of lessons)if(records[l.day]?.favorite)button('DAY '+l.day+'｜'+l.title,view,()=>lesson(l.day));if(!Object.values(records).some(r=>r.favorite))el('p','尚無收藏。',view)}
function history(day=last){stopHistory();screen='history';view.replaceChildren();el('h2','歷史成績',view);const select=el('select',null,view);for(const l of lessons){const o=el('option','DAY '+l.day+'｜'+l.title,select);o.value=l.day}select.value=day;select.onchange=()=>history(Number(select.value));const r=records[day];el('p',Number.isFinite(r?.score)?'最近 '+r.score+' 分｜最高 '+(r.bestScore??r.score)+' 分｜2.0 已記錄 '+(r.attemptCount||0)+' 次':'尚無測驗成績',view);const list=el('div',null,view);if(!user){el('p','登入後可查看雲端歷史。',list);return}historyStop=cloud.watchAttempts(user.uid,day,rows=>{list.replaceChildren();if(!rows.length)el('p','尚無2.0歷史紀錄；舊版最近成績仍保留。',list);for(const a of rows){const s=el('section',null,list);el('h3',a.score+' 分',s);el('p',a.createdAt?.toDate?.().toLocaleString('zh-TW')||'等待同步',s);el('p','錯題：'+(a.wrong.map(i=>i+1).join('、')||'無'),s)}},e=>status('歷史讀取失敗：'+e.message))}
$('home').onclick=home;$('review').onclick=review;$('resume').onclick=()=>lesson(last);const root=document.documentElement;root.className=localStorage.getItem('academy-theme')||'';$('theme').onclick=()=>{root.className=(root.className==='dark'||(!root.className&&matchMedia('(prefers-color-scheme: dark)').matches))?'light':'dark';localStorage.setItem('academy-theme',root.className)};
stats();home();
try{cloud=await import('./cloud.js');$('auth').disabled=false;$('auth').onclick=async()=>{try{if(user)await cloud.logout();else await cloud.login()}catch(e){status('登入操作失敗：'+e.message)}};cloud.watchAuth(u=>{const initialAuthState=!authInitialized;authInitialized=true;stopHistory();unsub.forEach(fn=>fn());unsub=[];user=u;records={};last=1;studyDays=0;finalRecord=null;searchTerm='';$('account').textContent=u?'已登入：'+(u.displayName||u.email||'Google 使用者'):'訪客';$('auth').textContent=u?'登出':'Google 登入';stats();if(screen==='home')home();if(!u){if(!initialAuthState&&screen==='lesson')lesson(active,false);status('訪客模式：可閱讀及測驗，登入後才會雲端同步。');return}status('已登入，正在讀取學習紀錄…');const uid=u.uid;const refresh=()=>{if(screen==='home')home();if(screen==='certificate')certificate()};unsub.push(cloud.watchStudy(uid,n=>{if(user?.uid===uid){studyDays=n;refresh()}},e=>status(e.message)));unsub.push(cloud.watchFinal(uid,r=>{if(user?.uid===uid){finalRecord=r;refresh()}},e=>status(e.message)));unsub.push(cloud.watchProgress(uid,r=>{if(user?.uid!==uid)return;records=r;stats();if(screen==='home')home();if(screen==='review')review();if(screen==='notes')notes();if(screen==='favorites')favorites();if(screen==='certificate')certificate();status('雲端學習紀錄已讀取')},e=>status('資料讀取失敗：'+e.message)));unsub.push(cloud.watchPosition(uid,d=>{if(user?.uid===uid&&Number.isInteger(d)&&d>=1&&d<=28)last=d},e=>status('位置讀取失敗：'+e.message)))})}catch(e){status('雲端功能載入失敗，仍可使用訪客教材：'+e.message)}

function renderDeep(day,parent){
  const d=deepLessons[day],wrap=el('section',null,parent),tabs=el('nav',null,wrap),body=el('div',null,wrap);
  let mode='basic';
  const basic=button('基礎篇｜15分鐘',tabs,()=>show('basic'));
  const advanced=button('進階篇｜30–45分鐘',tabs,()=>show('advanced'));
  function renderArticle(text,parentNode,kind){
    const article=el('article',null,parentNode,'lesson-article'),matches=[...text.matchAll(/^(?:##\s+(.+)|(第[一二三四五六七八九十]+章[｜:：]?[^\n]*)|([一二三四五六七八九十]+、[^\n]+))$/gm)];
    if(!matches.length){for(const part of text.split('\n').filter(Boolean))el('p',part,article);return}
    const toc=el('nav',null,parentNode,'chapter-toc');toc.setAttribute('aria-label','本篇章節目錄');
    const prefix='day-'+day+'-'+kind+'-';
    const lead=text.slice(0,matches[0].index).trim();if(lead)el('p',lead,article);
    matches.forEach((match,index)=>{
      const title=match[1]||match[2]||match[3],id=prefix+(index+1),anchor=el('a',title,toc);anchor.href='#'+id;
      const section=el('section',null,article,'lesson-chapter'),heading=el('h4',title,section);heading.id=id;
      const end=index+1<matches.length?matches[index+1].index:text.length;
      const lines=text.slice(match.index+match[0].length,end).trim().split('\n').map(x=>x.trim()).filter(Boolean);
      let list=null;
      for(const line of lines){
        const ordered=/^\d+[.)]\s+/.test(line),unordered=/^[-•]\s+/.test(line);
        if(ordered||unordered){
          if(!list||list.tagName!==(ordered?'OL':'UL'))list=el(ordered?'ol':'ul',null,section);
          el('li',line.replace(/^\d+[.)]\s+|^[-•]\s+/,''),list);
        }else{list=null;el('p',line,section)}
      }
    });
  }
  function show(selected){
    mode=selected;basic.setAttribute('aria-pressed',String(mode==='basic'));advanced.setAttribute('aria-pressed',String(mode==='advanced'));body.replaceChildren();
    el('h3',mode==='basic'?'基礎篇｜建議15分鐘':'進階篇｜建議30–45分鐘',body);
    renderArticle(d[mode],body,mode);
    if(d.diagram?.length){const diagram=el('div',null,body,'learning-diagram');diagram.setAttribute('aria-label','本課學習流程');d.diagram.forEach((step,index)=>{if(index)el('span','→',diagram);el('strong',step,diagram)})}
  }
  show(mode);
  if(d.cases?.length){const section=el('section',null,parent);el('h3','虛構案例｜'+d.cases.length+'則',section);for(const item of d.cases){const card=el('details',null,section,'case-card');el('summary',item.title,card);for(const [label,key] of [['情境','scene'],['任務','task'],['參考結果','answer']])if(item[key]){el('h4',label,card);el('p',item[key],card)}}}
  if(d.prompts?.length){const section=el('section',null,parent);el('h3','提示詞庫｜'+d.prompts.length+'組',section);for(const [index,item] of d.prompts.entries()){const prompt=typeof item==='string'?{title:'提示詞 '+(index+1),text:item}:item;const card=el('details',null,section,'prompt-card');el('summary',prompt.title||'提示詞 '+(index+1),card);if(prompt.purpose)el('p','用途：'+prompt.purpose,card);const pre=el('pre',prompt.text||prompt.prompt||'',card);if(prompt.check)el('p','使用後檢查：'+prompt.check,card);button('複製提示詞',card,async()=>{try{await navigator.clipboard.writeText(prompt.text||prompt.prompt||'');status('提示詞已複製')}catch{status('複製失敗，請手動選取文字')}})}}
  if(d.exercise){
    const section=el('section',null,parent);
    el('h3','實作練習與完整解答',section);
    el('p','練習檔和解答檔可分別下載，建議先完成練習再開啟解答。',section);
    const prefix='AI 智慧學習學院｜DAY'+String(day).padStart(2,'0');
    const exerciseText=prefix+'\n\n'+d.exercise.instructions;
    const solutionText=prefix+' 完整解答\n\n'+d.exercise.solution;
    downloadText(d.exercise.filename,'下載實作練習檔',exerciseText,section);
    downloadText(d.exercise.solutionFilename,'下載完整解答',solutionText,section);
    const details=el('details',null,section);el('summary','在頁面查看練習內容',details);el('pre',d.exercise.instructions,details);
    const answer=el('details',null,section);el('summary','在頁面查看完整解答',answer);el('pre',d.exercise.solution,answer);
  }
}
function downloadText(filename,label,content,parent){const link=el('a',label,parent,'download-link'),blob=new Blob([content],{type:'text/plain;charset=utf-8'});link.href=URL.createObjectURL(blob);link.download=filename;link.onclick=()=>setTimeout(()=>URL.revokeObjectURL(link.href),60000)}
