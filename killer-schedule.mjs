// 公開開催日時: 既存の本部公開設定(site)を利用。大会登録・参加記録は変更しない。
export const KILLER_THEATERS = Object.freeze({
  'dark-lord': {title:'THE DARK LORD（ダークロード限定）', date:'', time:''},
  artist: {title:'THE ARTIST（アーティスト限定）', date:'2027-01-16', time:'18:00'}
});
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export function validDate(date) {
  if(typeof date!=='string'||!datePattern.test(date))return false;
  const t=new Date(date+'T00:00:00Z');
  return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===date;
}
export function readSchedule(site,key) {
  const fallback=KILLER_THEATERS[key]||{date:'',time:''};
  const actual=site?.killer_schedules?.[key];
  const src=actual&&typeof actual==='object'?actual:fallback;
  const date=validDate(src.date)?src.date:'';
  const time=date&&timePattern.test(src.time||'')?src.time:'';
  return {date,time};
}
export function setSchedule(site,key,date,time) {
  if(!Object.hasOwn(KILLER_THEATERS,key))throw Error('対象大会が不明です');
  if(date&&!validDate(date))throw Error('正しい開催日を入力してください');
  if(time&&(!date||!timePattern.test(time)))throw Error('開始時刻には開催日も設定してください');
  return {...(site||{}),killer_schedules:{...(site?.killer_schedules||{}),[key]:{date,time}}};
}
export function scheduleLabel(schedule) {
  if(!validDate(schedule?.date))return '未定';
  const d=new Date(schedule.date+'T00:00:00+09:00');
  const wd=new Intl.DateTimeFormat('ja-JP',{weekday:'short',timeZone:'Asia/Tokyo'}).format(d);
  const [y,m,day]=schedule.date.split('-').map(Number);
  return y+'年'+m+'月'+day+'日（'+wd+'）'+(schedule.time?' '+schedule.time:'');
}
// 公開募集設定は大会登録・抽選・ポイントとは別に保存する。
export const RECRUITMENT_STATES=Object.freeze({preparing:'募集準備中',open:'参加募集中',closed:'募集終了'});
function safeEntryUrl(value){
  if(typeof value!=='string'||!value.trim()||value.length>2048)return '';
  try{const u=new URL(value.trim());return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}
}
export function readRecruitment(site,key){
  const v=site?.killer_recruitment?.[key];
  const url=safeEntryUrl(v?.url);
  let state=Object.hasOwn(RECRUITMENT_STATES,v?.state)?v.state:'preparing';
  if(state==='open'&&!url)state='preparing';
  return {state,url};
}
export function setRecruitment(site,key,state,url){
  if(!Object.hasOwn(KILLER_THEATERS,key))throw Error('対象大会が不明です');
  if(!Object.hasOwn(RECRUITMENT_STATES,state))throw Error('募集状態を選択してください');
  const raw=String(url||'').trim(),clean=safeEntryUrl(raw);
  if(raw&&!clean)throw Error('参加申込先には正しいHTTPSのURLを入力してください');
  if(state==='open'&&!clean)throw Error('募集開始前に参加申込先URLを設定してください');
  return {...(site||{}),killer_recruitment:{...(site?.killer_recruitment||{}),[key]:{state,url:clean}}};
}

export function renderHubSchedules(site, root=document) {
  let any=false;
  for(const key of Object.keys(KILLER_THEATERS)){
    const node=root.querySelector('[data-killer-schedule="'+key+'"]');
    const schedule=readSchedule(site,key);
    if(node){
      const recruitment=readRecruitment(site,key);
      const dateLabel=schedule.date?scheduleLabel(schedule):'開催日未定';
      node.textContent=dateLabel+(recruitment.state==='preparing'?'':' ／ '+RECRUITMENT_STATES[recruitment.state]);
      any=any||!!schedule.date||recruitment.state!=='preparing';
    }
  }
  const heading=root.querySelector('[data-killer-schedule-summary]');
  if(heading)heading.textContent=any?'キラー別大会・開催情報':'キラー別大会・開催準備中';
}
export function renderTheaterSchedule(site,key,root=document){
  const dateNode=root.querySelector('#killerScheduleDate');
  const statusNode=root.querySelector('#overview .status');
  const schedule=readSchedule(site,key);
  if(dateNode)dateNode.textContent=scheduleLabel(schedule);
  const recruitment=readRecruitment(site,key);
  if(statusNode)statusNode.textContent=recruitment.state==='open'?'参加募集中':recruitment.state==='closed'?'募集終了':schedule.date?'開催日決定':'開催準備中';
  const entry=root.querySelector('#entry');
  if(entry){
    let status=entry.querySelector('p.sub');
    if(status)status.textContent=RECRUITMENT_STATES[recruitment.state];
    let link=entry.querySelector('[data-killer-entry-link]');
    if(recruitment.state==='open'&&recruitment.url){
      if(!link){link=entry.ownerDocument.createElement('a');link.className='rulelink';link.setAttribute('data-killer-entry-link','');link.textContent='参加申込はこちら';link.target='_blank';link.rel='noopener noreferrer';entry.append(link);}
      link.href=recruitment.url;link.hidden=false;
    }else if(link){link.removeAttribute('href');link.hidden=true;}
  }
}
