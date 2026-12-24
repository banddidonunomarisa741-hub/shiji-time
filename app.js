'use strict';
const L=Ledger,$=q=>document.querySelector(q),root=$('#root'),modal=$('#modal');
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const icons={
 yawn:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M6.8 9.3q1.6 1.5 3.2 0m4 0q1.6 1.5 3.2 0M14.2 15a2.2 2.8 0 1 1-4.4 0 2.2 2.8 0 0 1 4.4 0',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v6l3 2',
 chart:'M4 20V9M12 20V4M20 20v-7',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
 sync:'M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5M4 14a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
 device:'M12 17H4a2 2 0 0 1-2-2V5q0-2 2-2h13q2 0 2 2v2M9 17v3m-4 0h7M15 11q0-1 1-1h5q1 0 1 1v9q0 1-1 1h-5q-1 0-1-1zM18 18h1',
 more:'M4 7h9m4 0h3M4 17h3m4 0h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 left:'M14.5 6l-6 6 6 6',right:'M9.5 6l6 6-6 6',plus:'M12 5v14M5 12h14',
 x:'M6 6l12 12M18 6 6 18',stop:'M6 6h12v12H6Z',play:'M7 5l11 7-11 7z',
 edit:'M13 6l5 5M4 20l5-1L21 7l-4-4L5 15z',trash:'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 down:'M4 15v5h16v-5M12 15V3M7 10l5 5 5-5',
 up:'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',
 yes:'M4 12l5 5L20 6',copy:'M9 9h12v12H9zM15 6V3H3v12h3',list:'M4 5h1M4 12h1M4 19h1M10 5h10m-10 7h10m-10 7h10',
 meal:'M3 11h18q-1 8-9 8t-9-8M9 21h6M8 3q-2 2 0 5m5-5q-2 2 0 5m5-5q-2 2 0 5',
 rest:'M5 18Q0 7 20 3 22 22 8 19M3 22l12-12',work:'M3 5h18v13H3zM8 21h8m-4-3v3M8 10l2 2-2 2m5 0h3',
 fun:'M9 7H6q-2 0-3 4L2 18q0 4 4 1l3-3h6l3 3q4 3 4-1l-1-7q-1-4-3-4h-9M6 12h4M8 10v4m7-1h.2M18 11h.2',undo:'M9 5l-6 6 6 6M3 11h10q7 0 7 7',
 bolt:'M13 2L4 14h7l-1 8 10-12h-8z',arrow:'M4 12h16m-6-6 6 6-6 6'
};
const icon=(k,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="${['stop','play'].includes(k)?'currentColor':'none'}" stroke-width="${k==='chart'?3:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
function btn(a,txt,ico='',cls='',label=''){return `<button type="button" class="${cls}" data-a="${esc(a)}" ${label?`aria-label="${esc(label)}" title="${esc(label)}"`:''}>${ico?icon(ico):''}${esc(txt)}</button>`}
const types={
 meal:{name:'吃饭',tone:'#ed8539',hue:'#a1470c',bg:'#ffebd6',list:['meal']},
 rest:{name:'休息',tone:'#32a885',hue:'#116249',bg:'#dbf4e9',list:['blank','stroll','walk','sleep','rest']},
 work:{name:'工作',tone:'#4d86dc',hue:'#204f92',bg:'#e0edff',list:['work']},
 fun:{name:'娱乐',tone:'#9572d9',hue:'#634299',bg:'#efe6ff',list:['video','game']}
};
const scene={
 meal:`<ellipse cx="72" cy="104" rx="51" ry="7" fill="#f7c897" stroke="none"/>
 <g transform="rotate(-4 71 65)"><path d="M47 80L32 32Q24 15 18 22T23 39L44 55" fill="#fff4e2"/>
 <path d="M27 36L56 54" stroke="#af561e"/><path d="M78 73l45-62m-32 62 47-52" stroke-width="5" stroke="#813c1f"/>
 <path d="M78 73l45-62m-32 62 47-52" stroke-width="1.5" stroke="#f8bb73"/>
 <path d="M22 61Q24 45 36 46 39 38 47 41 54 29 65 37 80 31 83 39 95 35 100 46 111 44 116 60Z" fill="#fffcf1"/>
 <path d="M82 46q7-12 19-8 7-10 16-1t-1 15L91 64z" fill="#6ab367" stroke="#376c47"/>
 <path d="M95 57l15-14m-10 8 1-8m3 5 8 1" stroke="#376c47" stroke-width="1.7"/>
 <path d="M44 57q-9-11 3-16 3-13 15-12 10-5 20 6 17 9 5 20z" fill="#fff7da"/>
 <ellipse cx="67" cy="44" rx="12" ry="10" fill="#ffc13d"/><path d="M62 42q3-4 6-3" stroke="#fff2bd" stroke-width="3"/>
 <path d="M49 88v11q18 6 38 1V88" fill="#ffcb84"/><path d="M15 57q6 40 55 40t53-40z" fill="#ef8039"/>
 <path d="M18 61q8 33 47 34Q37 85 33 61Z" fill="#ffae56" stroke="none"/>
 <rect x="13" y="54" width="112" height="9" rx="4" fill="#ffe4b7"/>
 <path d="M46 74q9 14 14 1 8 14 14 0 9 14 15-1" stroke="#ffecc3" stroke-width="3.5"/></g>
 <path d="M44 22q-5-5 0-9m15 7q-6-6 0-13M77 20q-4-4 0-9" stroke="#d77a39" stroke-width="2.6"/>`,
 rest:`<ellipse cx="76" cy="104" rx="56" ry="7" fill="#a6deca" stroke="none"/>
 <circle cx="100" cy="37" r="21" fill="#ffcd71" stroke="#bc8633"/>
 <path d="M79 38Q96 41 115 32M83 45q16 3 27-2" stroke="#ffebaf" stroke-width="2"/>
 <path d="M20 38h35c6 0 5-8-2-8-3-11-17-11-20-1-9-2-14 3-13 9Z" fill="#fbffed" stroke="#5a937c"/>
 <path d="M109 97q12-20 3-29T130 55q10 29-21 42Z" fill="#8fcf89"/>
 <path d="M112 97l12-29m-8 19 10-5" stroke-width="2"/>
 <path d="M26 102l71-42m-39 9 40 33M24 36l40 45" stroke-width="7" stroke="#245b4e"/>
 <path d="M26 102l71-42m-39 9 40 33M24 36l40 45" stroke-width="3.1" stroke="#e6b975"/>
 <path d="M20 40l43-9q1 27 39 36L59 80Q30 78 20 40Z" fill="#4eb68f"/>
 <path d="M31 39q7 29 40 37m-21-41q7 26 38 36" stroke="#fff5d4" stroke-width="7"/>
 <path d="M20 40l43-9q1 27 39 36L59 80Q30 78 20 40Z"/>
 <path d="M60 80l43-13m-84-27 46-10" stroke-width="5"/><path d="M60 80l43-13m-84-27 46-10" stroke="#e6b975" stroke-width="2"/>
 <path d="M18 85q-8-21-13-17 0 16 13 17zm4 6q-2-19 8-22 7 15-8 22" fill="#78c897"/>`,
 work:`<ellipse cx="74" cy="101" rx="60" ry="8" fill="#b9d6f8" stroke="none"/>
 <g transform="rotate(-6 78 65)"><path d="M18 81L26 29Q27 22 33 22H115Q123 22 121 31L112 81Z" fill="#548fdd"/>
 <path d="M28 75l7-44h77l-7 44z" fill="#ecfaff"/>
 <path d="M18 81h94l20 12q-2 6-10 6H37Q26 99 18 81Z" fill="#83b8f1"/>
 <path d="M18 81h94l20 12H34Z" fill="#bcdfff"/><path d="M38 84h64m-59 4h67" stroke="#6091c4" stroke-width="2" stroke-dasharray="4 5"/>
 <path d="M46 61l8-11 12 4 18-16m-5 0h5v6" stroke="#346dc0" stroke-width="3"/>
 <path d="M46 67h30" stroke="#84b5ed" stroke-width="3"/>
 <path d="M86 50h13v14H86z" fill="#ffd381"/></g>
 <g transform="rotate(9 110 77)"><path d="M103 81q-12-1-10-12 2-5 9-3" stroke-width="4"/><path d="M100 62h30v16q0 13-15 13t-15-13Z" fill="#fff6dd"/><ellipse cx="115" cy="62" rx="15" ry="4" fill="#bf8968"/>
 <path d="M113 53q-6-7 0-12m9 9q-3-4 0-9" stroke="#709fd8"/></g><path d="M14 24v11m-5-6h11m66-20v8m-4-4h8" stroke="#5694da" stroke-width="2.5"/>`,
 fun:`<ellipse cx="75" cy="103" rx="52" ry="7" fill="#d3bdf3" stroke="none"/>
 <g transform="rotate(-12 74 68)"><path d="M73 39Q54 15 80 14q13 1 6 10" stroke="#6c4d9e" stroke-width="3.5"/>
 <path d="M50 33Q28 30 20 57L9 83Q6 114 29 101L52 82H92L110 98Q136 110 130 82L120 54Q113 28 91 33Z" fill="#916edf"/>
 <path d="M50 29q-19-1-26 19L13 79q-5 28 17 13l21-16h42l18 15q23 12 20-9l-10-33q-9-24-28-20z" fill="#c4a9ff"/>
 <path d="M28 56l1-9q4-14 19-13h48" stroke="#e4d6ff" stroke-width="4"/>
 <path d="M37 45h9v9h9v9h-9v9h-9v-9h-9v-9h9z" fill="#615088"/>
 <circle cx="99" cy="45" r="5" fill="#ffb578"/><circle cx="91" cy="58" r="5" fill="#96e0ca"/>
 <circle cx="107" cy="61" r="5" fill="#fb9293"/><path d="M64 63h4m7 0h4" stroke-width="4"/></g>
 <path d="M28 19v13m-6-7h12m77-14v13m-6-7h12" stroke="#9c76d7"/><path d="M57 9v6m-3-3h6" stroke="#9c76d7"/>`
};
function artwork(k){return `<svg class="art" viewBox="0 0 144 116" fill="none" stroke="${types[k].hue}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${scene[k]}</svg>`}


const pad=n=>String(n).padStart(2,'0');
function digital(ms){let n=Math.max(0,Math.floor(ms/1000));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad).join(':')}
function how(ms,short=false){
 let s=Math.max(0,Math.floor(ms/1000)),m=Math.floor(s/60),h=Math.floor(m/60);
 return h?`${h}${short?'时':' 小时'}${m%60?' '+m%60+'分':''}`:m?`${m}${short?'分':' 分钟'}`:s?`${s} 秒`:ms>0?'不足 1 秒':'0 分钟'
}
const weekday=d=>'日一二三四五六'[new Date(L.start(d)+288e5).getUTCDay()];
const monthDay=d=>`${+d.slice(5,7)}月${+d.slice(8,10)}日`;
const today=()=>L.day(Date.now());
const browser=!window.ShijiAndroid&&location.hostname!=='127.0.0.1'&&location.hostname!=='localhost';
let date=today(),follow=true,view=new URLSearchParams(location.search).get('view')==='stats'?'stats':'track',span=7,filter='',rows=[],clips=[],undoable=null,flashTimer,link=null,status='solo',candidate='',promptInstall,ready=false;
let yawns=[];
const points=L.openStore(src=>{
 yawns=L.yawnList(points.read());
 if(src!=='peer')link?.changed();
 if(ready){
    render();
    if(modal.open&&modal.dataset.mode==='yawns')showYawns(+modal.dataset.span||1)
 }
},true);
async function mergeAll(items,src='peer'){
 const normal=[],extra=[];
 for(const o of items)(o?.kind==='yawn'?extra:normal).push(o);
 const a=normal.length?await store.merge(normal,src):false;
 const b=extra.length?await points.merge(extra,src):false;
 return a||b
}
const store=L.openStore(src=>{
 rows=L.project(store.read());
 if(src!=='peer')link?.changed();
 if(ready)render();
});
const onNow=(now=Date.now())=>rows.findLast?rows.findLast(x=>x.s<=now&&x.e>now):[...rows].reverse().find(x=>x.s<=now&&x.e>now);
const states={solo:'本机记录',connecting:'正在连接',waiting:'等另一端上线',connected:'已连接',error:'离线记录'};
const label=k=>k==='video'?'短视频':L.names[k];
const css=t=>`--tone:${types[t].tone};--hue:${types[t].hue};--pale:${types[t].bg}`;
function flash(text,undo=null){
 let el=$('#flash');clearTimeout(flashTimer);undoable=undo;
 el.innerHTML=esc(text)+(undo?btn('undo','撤销','undo',''):'' );el.hidden=false;
 flashTimer=setTimeout(()=>{el.hidden=true;undoable=null},undo?6500:3200)
}
function fail(err){
 let m=err?.message||'操作失败，请重试';
 if(modal.open&&$('#error'))$('#error').textContent=m;else flash(m)
}
function header(){
 $('#nav').innerHTML=btn('track','记录','clock',view==='track'?'current':'')+btn('stats','统计','chart',view==='stats'?'current':'');
 $('#tools').innerHTML=`<button type="button" data-a="pair" class="linkState" title="设备同步">${icon('device',19)}<span class="syncText">${states[status]}</span><i class="signal ${status}"></i></button>${btn('settings','','more','iconbtn','设置与备份')}`;
}
function dayBar(){
 const t=date===today();
 return `<div class="daybar"><div class="daypick"><button class="datebtn" data-a="pick">${icon('calendar',19)}${t?'今天':(date.slice(0,4)!==today().slice(0,4)?date.slice(0,4)+'年':'')+monthDay(date)}<span>${t?monthDay(date)+' · ':''}周${weekday(date)}</span></button>${btn('prev','','left','iconbtn','前一天')}${t?'':btn('next','','right','iconbtn','后一天')+btn('today','今天','','backtoday')}</div><div class="bj"><i></i>北京时间 <b id="wall">${L.fmt(Date.now(),true)}</b></div></div>`
}
function yawnTime(t){return L.fmt(t,true)+'.'+String(t%1000).padStart(3,'0')}
function onDate(d,n=1){
 const until=L.start(d)+L.DAY;
 return yawns.filter(x=>x.when>=until-n*L.DAY&&x.when<until)
}
function yawnPanel(){
 const n=view==='stats'?span:1,todayView=date===today(),marks=onDate(date,n);
 const last=marks[0]?.when;
 const recent=last?(n>1?L.day(last).slice(5)+' ':'')+L.fmt(last,true):'';
 const period=n>1?`近 ${n} 天`:todayView?'今天':'当天';
 return `<div class="yawnbar">
 ${todayView?`<button type="button" class="yawnAction" data-a="yawn" aria-label="记录一次哈欠" title="记录此刻，不结束计时">${icon('yawn',22)}哈欠 ${icon('plus',16)}</button>`:btn('yawnAdd','补记哈欠','plus','outline')}
 <button class="yawnHistory" data-a="yawns" data-n="${n}" aria-label="查看哈欠时间">
 <span>${period} <b>${marks.length}</b> 次</span><small>${recent?'最近 '+recent:'查看时间'}</small>${icon('right',16)}</button></div>`
}
async function recordYawn(when){
 const o=L.yawn(when);
 await points.merge([o],'local');
 flash('哈欠 '+L.fmt(when,true),{mark:o});
 try{if(!window.ShijiAndroid&&navigator.vibrate)navigator.vibrate(15)}catch{}
}
function showYawns(n=1){
 const data=onDate(date,n);
 let previous='';
 const html=data.map(o=>{
    const day=L.day(o.when),head=day===previous?'':`<h3>${monthDay(day)} · 周${weekday(day)}</h3>`;previous=day;
    const k=onNow(o.when)?.k;
    return head+`<button type="button" class="moment" data-a="yawnEdit:${o.id}"><time>${yawnTime(o.when)}</time><span>${k?label(k):'未记录活动'}</span>${icon('edit',16)}</button>`
 }).join('');
 popup('哈欠记录',`<div class="momHead"><b>${n>1?'近 '+n+' 天':monthDay(date)} · ${data.length} 次</b>${btn('yawnAdd','补记','plus','outline')}</div>
 <p class="desc">北京时间，按点击时刻记录。活动根据时间线匹配，不占用计时。</p>
 <div class="moments">${html||'<p class="explain">这段时间还没记过哈欠。</p>'}</div>`);
 modal.dataset.mode='yawns';modal.dataset.span=n
}
function editYawn(o=null){
 const when=o?o.when:Math.min(Date.now(),L.start(date)+L.DAY-1000);
 const time=L.stamp(when).slice(0,11)+yawnTime(when);
 form(o?'修改哈欠时间':'补记哈欠',`<label>日期和时间（北京）<input type="datetime-local" name="when" required step="0.001" value="${time}"></label><p class="desc">只更改这个时间点，不会调整任何活动时长。</p>`,
 async d=>{
    const next=L.parse(d.when);
    if(!Number.isFinite(next)||next>Date.now()||next<L.start('2000-01-02'))throw Error('请选择有效的过去时间');
    if(o&&!yawns.some(y=>y.id===o.id))throw Error('这条记录已变化，请重新打开');
    const item=L.yawn(next,o);if(!o)item.at=Date.now();
    await points.merge([item],'local');
    showDate(L.day(next));flash('已保存 '+L.fmt(next,true),{mark:item,before:o})
 },'保存',o?btn('yawnDel:'+o.id,'删除','trash','bad'):'')
}
function point(f,r){
 const a=2*Math.PI*f;
 return [160+r*Math.sin(a),160-r*Math.cos(a)].map(x=>x.toFixed(2)).join(' ')
}
function dialBase(){
 let s='';
 for(let i=0;i<96;i++){
  const large=i%4===0,block=i%24===0;
  s+=`<path d="M${point(i/96,138)} L${point(i/96,block?125:large?128:133)}" stroke="${block?'#283f48':large?'#879699':'#cdd6d4'}" stroke-width="${large?1.9:1.35}"/>`
 }
 return `<svg viewBox="0 0 320 320" class="dial" role="img" aria-label="24 小时活动环，顶部为零点"><g stroke-linecap="round">${s}</g><circle cx="160" cy="160" r="113" fill="none" stroke-width="14" stroke="#edf0ed"/><g id="arcs"></g><g fill="#788589" text-anchor="middle" font-size="11" font-weight="600"><text x="160" y="14">00</text><text x="310" y="164">06</text><text x="160" y="314">12</text><text x="10" y="164">18</text></g></svg>`
}
const base=dialBase();
function arcs(data,now){
 const from=L.start(date), ring=2*Math.PI*113;
 let out=data.clips.map(({s,e,k})=>`<circle cx="160" cy="160" r="113" fill="none" stroke-width="14" stroke="${types[L.kinds[k]].tone}" stroke-dasharray="${Math.max(.08,ring*(e-s)/L.DAY)} ${ring}" transform="rotate(${360*(s-from)/L.DAY-90} 160 160)"/>`).join('');
 if(date===today()){
  let f=(now-from)/L.DAY;
  out+=`<g transform="rotate(${f*360} 160 160)"><path d="M160 16V59" stroke="#19333b" stroke-width="2.5" stroke-linecap="round"/><circle cx="160" cy="47" r="6.5" fill="#19333b" stroke="white" stroke-width="3"/></g>`
 }
 return out
}
function dial(data,now){
 const active=onNow(now),live=date===today(),group=active&&L.kinds[active.k];
 return `<section class="clockcard card"><div class="disc">${base}<div class="center" style="${group&&live?css(group):''}">
 <div class="activity">${live&&active?`<i></i>${label(active.k)}中`:live?'尚未开始':'当日已记录'}</div>
 <strong id="elapsed">${digital(live?(active?now-active.s:0):data.sum)}</strong>
 <small>${live?(active?`${L.day(active.s)!==date?monthDay(L.day(active.s))+' ':''}${L.fmt(active.s)} 开始`:'点选一项开始记录'):'按北京时间汇总'}</small>
 ${live&&active?btn('end','结束','stop','finish'):live?'':btn('today','回到今天','','finish')}</div></div>
 <div class="clockfoot"><span>已记录 <b id="tracked">${how(data.sum)}</b></span><span>未记录 <b id="gaps">${how(data.missing)}</b></span></div></section>`
}
function grid(data){
 const active=onNow(),isToday=date===today();
 return `<div class="tiles">${Object.entries(types).map(([k,v])=>{
 const selected=isToday&&L.kinds[active?.k]===k;
 const action=!isToday?'add:'+v.list[0]:v.list.length===1?'go:'+k:'choose:'+k;
 return `<section class="tile ${selected?'selected':''} ${k}" style="${css(k)}">
 <button class="touch" type="button" data-a="${action}" aria-label="${isToday?'开始':'补记'}${v.name}"><span class="tileTitle">${v.name}${selected?`<i>${icon('yes',13)}记录中</i>`:''}</span>
 <span data-total="${k}" class="tval">${how(data.totals[k])}</span>${artwork(k)}
 ${v.list.length===1?`<span class="launch">${icon(selected?'yes':isToday?'play':'plus',15)}</span>`:''}</button>
 ${v.list.length>1?`<div class="sub">${v.list.slice(0,3).map(x=>btn((isToday?'go:':'add:')+x,label(x),'',selected&&active?.k===x?'now':'')).join('')}</div>`:''}</section>`
 }).join('')}</div>`
}
function bar(data){
 const from=L.start(date);
 let bars=data.clips.map(c=>`<i title="${label(c.k)} · ${how(c.e-c.s)}" style="left:${100*(c.s-from)/L.DAY}%;width:${100*(c.e-c.s)/L.DAY}%;background:${types[L.kinds[c.k]].tone}"></i>`).join('');
 const nowMark=date===today()?`<span class="mark" style="left:${Math.min(100,(Date.now()-from)/864000)}%"></span>`:'';
 const marks=onDate(date).map(o=>`<b class="yawnDot" title="哈欠 ${yawnTime(o.when)}" style="left:${(o.when-from)/864000}%"></b>`).join('');
 return `<div class="strip">${bars}${nowMark}${marks}</div><div class="scale">${[0,3,6,9,12,15,18,21,24].map(t=>`<span>${pad(t)}:00</span>`).join('')}</div>`
}
function timeRow(c,i){
 const {s,e,k,original:o}=c,t=L.kinds[k],live=o.e===Infinity&&date===today(),beg=s===o.s?L.fmt(s):'00:00',end=live?'至今':e===L.start(date)+L.DAY?'24:00':L.fmt(e);
 return `<button data-a="edit:${i}" class="event" style="${css(t)}"><span class="symbol">${icon(t,17)}</span><b>${label(k)} ${live?'<i class="live"></i>':''}</b><span class="range">${beg} – ${end}</span><span class="duration" ${live?'id="lastDur"':''}>${how(e-s)}</span>${icon('edit',16)}</button>`
}
function timeline(data){
 clips=data.clips.slice().reverse();
 const list=clips.map((c,i)=>!filter||filter===L.kinds[c.k]?timeRow(c,i):'').join('');
 return `<section class="card timeline"><div class="heading"><h2>时间线</h2><div class="lineOps">${clips.length?`<select id="filter" aria-label="筛选活动">${[['','全部'],...Object.entries(types).map(([t,o])=>[t,o.name])].map(([k,v])=>`<option value="${k}" ${filter===k?'selected':''}>${v}</option>`).join('')}</select>`:''}${btn('add','补记','plus','outline')}</div></div>
 <div id="daystrip">${bar(data)}</div>
 <div class="events">${list||`<div class="empty">${icon('clock',19)}${!clips.length?(date===today()?'今天还没有记录，切换活动时会自动衔接。':'这一天还没有记录。'):'没有这一类记录。'}</div>`}</div></section>`
}
function tick(){
 if(!ready||document.hidden)return;
 const now=Date.now();
 if(follow&&today()!==date){date=today();filter='';render();return}
 if($('#wall'))$('#wall').textContent=L.fmt(now,true);
 if(view!=='track'||!$('#elapsed'))return;
 const active=onNow(now),s=L.start(date),data=L.range(rows,s,s+L.DAY,now);
 if(data.clips.length!==clips.length){render();return}
 $('#elapsed').textContent=digital(date===today()?(active?now-active.s:0):data.sum);
 $('#arcs').innerHTML=arcs(data,now);
 if($('#lastDur')&&active)$('#lastDur').textContent=how(now-Math.max(s,active.s));
 $('#tracked').textContent=how(data.sum);$('#gaps').textContent=how(data.missing);
 document.querySelectorAll('[data-total]').forEach(el=>el.textContent=how(data.totals[el.dataset.total]));
 if(!data.clips.length||new Date(now).getSeconds()%10===0)$('#daystrip').innerHTML=bar(data)
}
function stats(){
 const from=L.start(date)-(span-1)*L.DAY,data=L.range(rows,from,L.start(date)+L.DAY);
 const vals=Array.from({length:span},(_,i)=>L.range(rows,from+i*L.DAY,from+(i+1)*L.DAY));
 const peak=Math.max(...vals.map(x=>x.sum),1),pct=m=>data.sum?(m/data.sum*100).toFixed(1)+'%':'—';
 return `<section class="card analysis"><div class="heading"><h2>时间分布</h2><div class="toggle">${[1,7,30].map(n=>btn('span:'+n,n===1?'当日':'近 '+n+' 天','',span===n?'active':'')).join('')}</div></div>
 <p class="desc">${L.day(from)}${span===1?'':' 至 '+date}　·　已记录 ${how(data.sum)}</p>
 <div class="breakdown">${Object.entries(types).map(([k,v])=>`<section style="${css(k)}"><b>${icon(k)}${v.name}</b><strong>${how(data.totals[k])}</strong><div class="meter"><i style="width:${pct(data.totals[k])==='—'?'0%':pct(data.totals[k])}"></i></div><small>占已记录时间 ${pct(data.totals[k])}</small></section>`).join('')}</div>
 ${span>1?`<h3>每天的时间</h3><div class="bars">${vals.map((x,i)=>{
 const d=L.day(from+i*L.DAY);
 return `<button data-a="jump:${d}" title="${d} · ${how(x.sum)}"><span>${Object.keys(types).map(k=>`<i style="background:${types[k].tone};height:${x.totals[k]/peak*100}%"></i>`).join('')}</span><small>${span===7?d.slice(5).replace('-','/'):i%4===0?d.slice(8):''}</small></button>`}).join('')}</div>`:''}
 <h3>休息和娱乐明细</h3><div class="detail">${['rest','fun'].map(t=>`<div>${types[t].list.map(k=>`<div><span>${label(k)}</span><b>${how(data.by[k]||0)}</b></div>`).join('')}</div>`).join('')}</div>
 <p class="desc">仅统计实际记录的时间，跨日自动拆分。空白时段保留为未记录。</p></section>`
}
function render(){
 const now=Date.now(),s=L.start(date),data=L.range(rows,s,s+L.DAY,now);
 header();root.innerHTML=dayBar()+yawnPanel()+(view==='track'?`<div class="board">${dial(data,now)}${grid(data)}</div>${timeline(data)}`:stats());
 if($('#arcs'))$('#arcs').innerHTML=arcs(data,now);
 if($('#filter'))$('#filter').onchange=e=>{filter=e.target.value;render()};
}


function popup(title,body){
 delete modal.dataset.mode;
 modal.innerHTML=`<div class="heading"><h2 id="modalTitle">${esc(title)}</h2>${btn('close','','x','iconbtn','关闭')}</div>${body}<p id="error" role="alert"></p>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
function form(title,body,save,btnText='保存',extras=''){
 popup(title,`<form id="editForm">${body}<div class="actions">${extras}${btn('close','取消','','outline')}<button type="submit" class="solid">${btnText}</button></div></form>`);
 $('#editForm').onsubmit=async e=>{
   e.preventDefault();let b=e.target.querySelector('[type=submit]');if(b.disabled)return;
   b.disabled=true;
   try{await save(Object.fromEntries(new FormData(e.target)),e.target);modal.close()}catch(err){fail(err)}finally{b.disabled=false}
 }
}
const warn=(title,txt,run,label='确认')=>form(title,`<p class="explain">${esc(txt)}</p>`,run,label);
function choose(t){
 const v=types[t];
 popup('开始'+v.name,`<div class="pick" style="${css(t)}">${v.list.map(k=>btn('go:'+k,k==='rest'?'其他休息':label(k),t,'option')).join('')}</div>`)
}
function showDate(d){
 if(!/^\d\d\d\d-\d\d-\d\d$/.test(d)||d<'2000-01-02'||d>today())throw Error('请选择今天或之前的日期');
 date=d;follow=date===today();filter='';render()
}
function pickDate(){
 form('查看日期',`<label>按北京时间<input type="date" name="day" value="${date}" max="${today()}" min="2000-01-02" required></label>`,x=>showDate(x.day),'查看',btn('home','今天','','text'))
}
function makeOp(parts){
 const last=store.read().reduce((v,o)=>Math.max(v,o.at),0);
 return L.op(parts,Math.max(Date.now(),Math.min(Date.now()+60000,last+1)))
}
async function commit(parts,notice){
 let op=makeOp(parts);
 await store.merge([op],'local');
 flash(notice,op)
}
async function go(k){
 if(!Object.hasOwn(L.kinds,k))return;
 let now=Date.now(),cur=onNow(now);
 modal.close();
 if(k==='off'&&!cur)return;
 if(cur&&cur.k===k){flash('正在记录'+label(k));return}
 date=today();follow=true;view='track';filter='';
 await commit([{s:now,e:0,k}],k==='off'?'已结束'+label(cur.k)+' · '+how(now-cur.s):'开始'+label(k));
 try{if(!window.ShijiAndroid&&navigator.vibrate)navigator.vibrate(20)}catch{}
 if(!window.ShijiAndroid)navigator.storage?.persist?.().catch(()=>{})
}
function typeInput(selected){
 return `<select name="k" aria-label="活动类型">${Object.values(types).map(t=>`<optgroup label="${t.name}">${t.list.map(k=>`<option value="${k}" ${selected===k?'selected':''}>${k==='rest'?'其他休息':label(k)}</option>`).join('')}</optgroup>`).join('')}</select>`
}
function editor(c,k='work'){
 let now=Date.now(),o=c?.original,live=o?.e===Infinity&&date===today(),s,e;
 if(c){s=c.s;e=c.e;k=c.k}
 else{
   const start=L.start(date),end=Math.min(now,start+L.DAY);
   const dayClips=L.range(rows,start,end).clips;
   let last=end;
   for(let i=dayClips.length-1;i>=0&&dayClips[i].e>=last-999;i--)last=dayClips[i].s;
   e=last>start+60000?last:end;
   let prev=dayClips.filter(r=>r.e<=e).at(-1)?.e||start;
   s=Math.max(prev,e-1800000);
   if(s>=e-1000)s=e-1800000
 }
 const input=(key,name,val)=>`<label>${name}<input name="${key}" type="datetime-local" step="1" value="${L.stamp(val)}" required></label>`;
 let originalActive=onNow()?.s;
 form(c?'编辑记录':'补记时间',`<label>活动${typeInput(k)}</label>${input('s','开始时间',s)}${input('e','结束时间',e)}
 ${live?'<label class="check"><input type="checkbox" name="live" checked>仍在进行，继续计时</label>':''}
 <p class="explain" id="calc"></p><p class="desc">北京时间。重叠部分会改为当前活动，同一分钟只统计一次。${c&&c.s!==o.s?'本次仅编辑这一天的部分。':''}</p>`,async d=>{
    const x=d.s===L.stamp(s)?s:L.parse(d.s),y=d.live?0:d.e===L.stamp(e)?e:L.parse(d.e);
    if(!Number.isFinite(x)||!Number.isFinite(y)||(!d.live&&x>=y))throw Error('结束时间需要晚于开始时间');
    if(x>Date.now()||y>Date.now())throw Error('不能记录未来的时间');
    if(c&&live&&originalActive!==onNow()?.s)throw Error('另一端已切换活动，请关闭后重新编辑');
    if(c&&!rows.some(r=>r.k===o.k&&r.s===o.s&&r.e===o.e))throw Error('原记录有变化，请重新打开');
    const parts=c?[{s,e:live?0:e,k:'off'}]:[];
    parts.push({s:x,e:y,k:d.k});
       filter='';date=L.day(x);follow=date===today();
    await commit(parts,'已保存'+label(d.k))
 },'保存',c?btn('delete:'+clips.indexOf(c),'删除','trash','bad'):'');
 const f=$('#editForm'),redraw=()=>{
    const val=f.elements.live?.checked;
    f.elements.e.disabled=!!val;
    const diff=(val?Date.now():L.parse(f.elements.e.value))-L.parse(f.elements.s.value);
    $('#calc').textContent=diff>0?'时长　'+how(diff):'请检查时间'
 };
 if(c){
   const del=f.querySelector('.bad');del.removeAttribute('data-a');
   del.onclick=()=>{
      warn('移除这段时间',`删除 ${label(k)}（${L.fmt(s)} 至 ${live?'现在':L.fmt(e)}）？这段时间将显示为未记录。`,async()=>{
        if(!rows.some(r=>r.k===o.k&&r.s===o.s&&r.e===o.e))throw Error('原记录有变化，请重新打开');
        await commit([{s,e:live?0:e,k:'off'}],'已删除记录')
      },'删除')
   }
 }
 f.oninput=redraw;redraw()
}
function saveFile(name,text,type){
 if(window.ShijiAndroid?.saveText){window.ShijiAndroid.saveText(name,text);return}
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function toCSV(){
 let out=['北京时间日期,开始时间,结束时间,分类,具体活动,时长秒,状态'],now=Date.now();
 for(let r of rows){
   let s=r.s;
   const last=Math.min(now,r.e);
   while(s<last){
     const d=L.day(s),e=Math.min(L.start(d)+L.DAY,last);
     out.push([d,L.stamp(s).replace('T',' '),L.stamp(e).replace('T',' '),types[L.kinds[r.k]].name,label(r.k),((e-s)/1000).toFixed(1),r.e===Infinity&&e===now?'进行中':'完成'].join(','));s=e
   }
 }
 for(const y of yawns){
   const ts=L.day(y.when)+' '+yawnTime(y.when);
   out.push([L.day(y.when),ts,ts,'哈欠',label(onNow(y.when)?.k||'off'),0,'时间点'].join(','))
 }
 const columns=out.shift();out.sort();out.unshift(columns);
 saveFile('时迹-'+today()+'.csv','\ufeff'+out.join('\r\n'),'text/csv')
}
function prefs(){
 popup('设置与备份',`<div class="menu">${btn('pair','设备同步','device')}${btn('csv','导出时间明细 CSV','down')}${btn('json','备份全部记录 JSON','down')}${btn('restore','从备份合并记录','up')}${promptInstall?btn('install','安装到本机','plus'):''}</div>
 <p class="desc">记录仅存在这台设备的本地数据库中。换设备或清理应用数据前先备份。JSON 包含更正与删除历史，不含配对码，请妥善保管。</p>
 <p class="desc">日期统一按北京时间（UTC+8）。点活动立即切换，点时间线可修改。锁屏和关闭页面不会结束计时。睡觉可点「休息」后选择。</p>
 <p class="desc">时迹 1.1　·　共 ${rows.length} 段活动</p>`)
}
$('#backup').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
   if(file.size>25*1024*1024)throw Error('备份不能超过 25 MB');
   const data=JSON.parse(await file.text());
   if(data.schema!=='shiji-1'||!Array.isArray(data.ops)||data.ops.length>120000||data.ops.some(x=>!L.normal(x)))throw Error('请使用时迹导出的 JSON 备份');
   const marks=data.yawns??[];
   if(!Array.isArray(marks)||marks.length>120000||marks.some(x=>!L.normalYawn(x)))throw Error('哈欠记录格式无效');
   let pending=[...data.ops.filter(x=>!store.has(x.id)),...marks.filter(x=>!points.has(x.id))];
   if(!pending.length){flash('已包含此备份的全部记录');modal.close();return}
   warn('合并备份',`将合并 ${pending.length} 条新增操作。重复数据会跳过，同一时间以较晚的操作为准。`,async()=>{await mergeAll(pending,'local');flash('备份已合并')},'合并')
 }catch(error){fail(error)}
};
const storageKey='sj.pair.v1';
function currentKey(){return localStorage.getItem(storageKey)||''}
function syncStatus(s){
 status=s;
 document.querySelectorAll('.syncText').forEach(n=>n.textContent=states[status]);
 document.querySelectorAll('.signal').forEach(n=>n.className='signal '+status)
}
function connect(key){
 link?.close();link=null;
 if(!key){syncStatus('solo');return}
 syncStatus('connecting');
 const client=new SyncLink({key,read:()=>[...store.read(),...points.read()],merge:items=>mergeAll(items),state:code=>{if(link===client)syncStatus(code)}});
 link=client;client.start()
}
function pairing(){
 const paired=currentKey();
 popup('设备同步',`<p class="pairState"><i class="signal ${status}"></i><b class="syncText">${states[status]}</b></p>
 <p class="explain">${paired?'打开另一台设备的时迹，两端同时在线时自动交换记录。两边的操作会合并，重叠的时间以较晚的操作为准。':'在一台设备上生成配对码，另一台扫码或输入。同一时刻只在一台设备上点选活动即可。'}</p>
 <div class="stack">${paired?btn('reveal','查看我的配对码','device','solid')+btn('reconnect','重新连接','sync','outline')+btn('unlink','断开配对','','bad'):btn('create','生成配对码','plus','solid')+btn('enter','我有配对码','device','outline')}</div>
 <p class="desc">哈欠记录需两端都更新到 1.1 或以上。配对后，含更正和删除历史的记录会端到端加密，经 EMQX 或 HiveMQ 公共中继实时转发。中继可见网络地址和流量，无需在中继存档。离线先记在本机，两端同时打开再同步。也可用 JSON 备份合并。</p>
 <p class="desc">持有码的人可读取或更改记录。只在自己的设备间传递，勿公开分享。</p>`)
}
function showCode(key,create){
 candidate=key;
 const qr=qrcode(0,'M');qr.addData(key);qr.make();
 popup(create?'在另一台设备上使用此码':'我的配对码',`<div class="code">${qr.createSvgTag({cellSize:5,margin:13,scalable:true})}<strong>${esc(key)}</strong></div>
 <p class="desc">安卓端点「我有配对码」，拍下这个二维码或粘贴上面的配对码。请勿把截图发给他人。</p>
 <div class="actions">${btn('copy','复制','copy','outline')}${create?btn('confirmPair','启用配对','yes','solid'):btn('close','完成','','solid')}</div>`)
}
function enable(key){
 const normalized=SyncLink.normalize(key);
 if(!normalized)throw Error('配对码需要 32 个字母或数字，检查是否抄错');
 localStorage.setItem(storageKey,normalized);connect(normalized);candidate='';pairing()
}
function enterCode(){
 form('输入配对码',`<label>另一台设备的配对码<input required id="pairKey" type="text" name="key" maxlength="64" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="粘贴或输入 32 位配对码"></label>
 ${window.ShijiAndroid?.scanCode?btn('scan','拍照或选取二维码','device','outline wide'):''}
 <p class="desc">请对照另一台设备的配对码。配对后，两端同时打开即可合并记录，首次连接可能需要几十秒。</p>`,d=>{enable(d.key);flash('请保持两端在线，等待连接')},'配对')
}
window.pairByScan=raw=>{
 if(!modal.open||!$('#pairKey'))return;
 const v=SyncLink.normalize(String(raw));
 if(!v){$('#error').textContent='没有识别到时迹配对码';return}
 $('#pairKey').value=v;$('#error').textContent=''
};
async function action(a){
 const [cmd,value]=a.split(':');
 switch(cmd){
 case 'yawns':return showYawns(view==='stats'?span:1);
 case 'yawnAdd':return editYawn();
 case 'yawnEdit':case 'yawnDel':{
  const o=yawns.find(x=>x.id===value);
  if(!o)throw Error('这条记录已发生变化');
  if(cmd==='yawnEdit')return editYawn(o);
  return warn('删除哈欠记录',`移除 ${L.day(o.when)} ${yawnTime(o.when)} 这次哈欠？`,async()=>{
    const item=L.yawn(o.when,o,true);
    await points.merge([item],'local');flash('已删除哈欠记录',{mark:item,before:o})
  },'删除')
 }
 case 'home':case 'track':case 'stats':modal.close();view=cmd==='stats'?'stats':'track';showDate(today());break;
 case 'pick':return pickDate();
 case 'prev':case 'next':return showDate(L.jump(date,cmd==='prev'?-1:1));
 case 'today':return showDate(today());
 case 'jump':view='track';showDate(value);break;
 case 'span':span=+value;render();break;
 case 'choose':return choose(value);
 case 'go':return go(value);
 case 'end':return go('off');
 case 'edit':return editor(clips[+value]);
 case 'add':return editor(null,value);
 case 'close':candidate='';modal.close();break;
 case 'undo':{
  if(!undoable)return;
  const last=undoable;undoable=null;
  if(last.mark){
    const {mark,before}=last;
    if(points.read().some(x=>x.target===mark.target&&(x.at>mark.at||(x.at===mark.at&&x.id>mark.id))))throw Error('这条记录已更改');
    await points.merge([L.yawn(before?.when??mark.when,mark,!before)],'local');
  }else await store.merge([L.undo(last)],'local');
  flash('已撤销');break}
 case 'pair':return pairing();
 case 'create':return showCode(SyncLink.key(),true);
 case 'confirmPair':return enable(candidate);
 case 'copy':{
  if(window.ShijiAndroid?.copyText)window.ShijiAndroid.copyText(candidate);
  else try{await navigator.clipboard.writeText(candidate)}catch(e){const r=document.createRange();r.selectNodeContents($('.code strong'));getSelection().removeAllRanges();getSelection().addRange(r);$('#error').textContent='配对码已选中，请手动复制';return}
  $('[data-a="copy"]').textContent='已复制';break}
 case 'enter':return enterCode();
 case 'scan':return window.ShijiAndroid.scanCode();
 case 'reveal':return showCode(currentKey(),false);
 case 'reconnect':connect(currentKey());return pairing();
 case 'unlink':return warn('断开这台设备？','保留本机记录并停止同步。要撤销旧配对码，请在保留的设备上重新生成配对码。',()=>{localStorage.removeItem(storageKey);connect('');flash('已断开配对')},'断开');
 case 'settings':return prefs();
 case 'json':return saveFile('时迹备份-'+today()+'.json',JSON.stringify({schema:'shiji-1',exported:L.stamp(Date.now()),ops:store.read(),yawns:points.read()}),'application/json');
 case 'csv':return toCSV();
 case 'restore':return $('#backup').click();
 case 'install':if(promptInstall){await promptInstall.prompt();promptInstall=null;modal.close()}break
 }
}
document.addEventListener('click',async e=>{
 const pressed=Date.now();
 const b=e.target.closest('[data-a]');if(!b||b.disabled||!ready)return;
 if(b.dataset.a==='yawn'){try{await recordYawn(pressed)}catch(err){fail(err)}return}
 b.disabled=true;try{await action(b.dataset.a)}catch(err){fail(err)}finally{b.disabled=false}
});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e});
window.addEventListener('storage',e=>{if(ready&&e.key===storageKey)connect(currentKey())});
document.addEventListener('visibilitychange',async()=>{if(ready&&!document.hidden){await Promise.all([store.reload(),points.reload()]);if(follow)date=today();render()}});
modal.addEventListener('close',()=>{if(!modal.open){candidate='';modal.innerHTML=''}});
if(browser&&location.protocol==='https:'&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
(async()=>{
 try{
  await Promise.all([store.init(),points.init()]);rows=L.project(store.read());yawns=L.yawnList(points.read());ready=true;render();
  setInterval(()=>{if(view==='stats'&&ready&&!document.hidden&&!modal.open)render()},30000);
  setInterval(tick,1000);
  try{connect(currentKey())}catch(e){syncStatus('error')}
 }catch(e){root.innerHTML=`<section class="card analysis"><h2>无法打开本机记录</h2><p>请允许此应用使用本机存储，再重新打开。${esc(e.message)}</p></section>`}
})();

