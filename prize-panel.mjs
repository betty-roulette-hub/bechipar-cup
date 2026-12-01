export const rankShares=amount=>{const second=Math.floor(amount*.3),third=Math.floor(amount*.1);return [amount-second-third,second,third]};
export const yen=n=>Number(n).toLocaleString('ja-JP')+'円';
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!=null)x.textContent=txt;if(cls)x.className=cls;return x};
export function publicRender(root,data,{overlay=false}={}){
 const s=data?.season, events=Array.isArray(data?.events)?data.events:[], current=events.find(e=>e.status==='open');
 if(!s){root.hidden=true;return}
 root.hidden=false;const historyOpen=!!root.querySelector('details[open]');root.replaceChildren();
 const card=el('div',null,'cup-prize-card');root.append(card);
 card.append(el('div','★ BECHIPAR CUP ★','jp-kicker'),el('h2','特別ミッション賞金'),el('div','¥'+Number(s.mission_balance).toLocaleString('ja-JP'),'jp-amount'));
 const rows=el('div',null,'jp-rows');
 for(const [k,v] of [['シーズン',s.season],['特別賞金上限',yen(10000)],['未達成時の次回追加',s.closed?'シーズン終了':yen(Math.min(2000,10000-s.mission_balance))],...(Number(s.sponsor_balance)>0?[['余剰協賛金',yen(s.sponsor_balance)]]:[]),...(current?[['対象大会',current.name],['通常賞金',yen(current.normal_amount)]]:[])]) rows.append(el('span',k),el('strong',v));
 card.append(rows);
 if(current)card.append(el('p','ミッション：'+current.mission,'jp-caption'));
 card.append(el('p',s.closed?'シーズン終了':current?.kind==='final'?'シーズン最終大会：未達成分は順位賞金へ':'未達成なら次回大会に全額キャリーオーバー','jp-caption'));
 if(!overlay){const d=el('details');d.open=historyOpen;const list=events.filter(e=>e.status!=='open');d.append(el('summary','過去の賞金・繰越履歴'));if(!list.length)d.append(el('p','履歴はまだありません'));for(const e of list){let status={achieved:'達成・'+yen(e.mission_paid)+(e.winners?.length?' ／ '+e.winners.join('、'):''),missed:e.kind==='final'?'未達成・順位賞金に'+yen(e.rank_bonus)+'追加':'未達成・'+yen(e.mission_amount)+'繰越',cancelled:'中止・積立取り消し'}[e.status];d.append(el('p',e.name+' ／ '+status));}card.append(d)}
}
export function connectPublic(root,rpc,opts={}){
 let busy=false;async function update(){if(busy)return;busy=true;try{publicRender(root,await rpc('cup_prize_public'),opts)}catch(e){console.warn('特別賞金台帳未接続',e)}finally{busy=false}}update();return setInterval(update,15000)
}
export function initAdmin(root,rpc,msg,run){
 let snapshot=null;
 const q=id=>root.querySelector('#'+id);
 const txt=(id,t)=>q(id).textContent=t;
 function render(){
  const s=snapshot?.season,e=snapshot?.events?.find(e=>e.status==='open');
  txt('jpAdminStatus',s?('シーズン '+s.season+(s.closed?' ／終了':'')+' ｜ 特別賞金 '+yen(s.mission_balance)+' ｜ 余剰協賛 '+yen(s.sponsor_balance)):'シーズン未登録');
  q('jpSeasonForm').hidden=!!s&&!s.closed;
  q('jpOpenForm').hidden=!s||s.closed||!!e;
  q('jpCreditForm').hidden=!s||s.closed||!snapshot.sponsor_enabled||e?.kind==='final';
  q('jpResolveForm').hidden=!e;
  q('jpActive').textContent=e?e.name+' ｜ 通常 '+yen(e.normal_amount)+' ｜ 特別 '+yen(e.mission_amount)+' ｜ '+e.mission:'';
  const h=q('jpHistory');h.replaceChildren();
  for(const row of snapshot?.events||[]){
    const state={open:'開催予定・未精算',achieved:'達成',missed:'未達成',cancelled:'中止'}[row.status];
    const p=el('p',row.name+' ｜ '+state+' ｜ 通常 '+yen(row.normal_amount)+' ／ 特別 '+yen(row.mission_amount));
    if(row.status==='achieved'){const n=row.winners.length,base=Math.floor(row.mission_paid/n),extra=row.mission_paid%n;p.append(el('span',' ｜ 配分：'+row.winners.map((w,i)=>w+' '+yen(base+(i<extra?1:0))).join('、')));}
    if(row.kind==='final'&&['missed','achieved'].includes(row.status)){const shares=rankShares(Number(row.normal_amount)+Number(row.rank_bonus));p.append(el('span',' ｜ 最終順位賞金：優勝 '+yen(shares[0])+' ／ 準優勝 '+yen(shares[1])+' ／ 3位 '+yen(shares[2])));}
    h.append(p)
  }
 }
 async function refresh(){try{snapshot=await rpc('cup_prize_admin');q('jpAdminBody').hidden=false;render()}catch(e){q('jpAdminBody').hidden=true;txt('jpAdminStatus','追加SQLの実行が必要です：'+e.message)}}
 function bind(id,op,transform){q(id).onsubmit=ev=>{ev.preventDefault();const f=ev.currentTarget;let p=Object.fromEntries(new FormData(f));try{p=transform?transform(p):p}catch(e){msg(e.message);return}if(!confirm('この内容で賞金台帳を更新しますか？'))return;run(async()=>{snapshot=await rpc('cup_prize_action',{op,p});f.reset();render();msg('賞金台帳を更新しました')})}}
 bind('jpSeasonForm','season');bind('jpOpenForm','open',p=>({...p,normal_amount:Number(p.normal_amount)}));bind('jpCreditForm','credit',p=>({...p,amount:Number(p.amount)}));bind('jpResolveForm','resolve',p=>({...p,id:snapshot.events.find(e=>e.status==='open').id,winners:p.result==='achieved'?p.winners.split('\n').map(s=>s.trim()).filter(Boolean):[]}));
 return refresh;
}
