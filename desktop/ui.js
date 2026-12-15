const $=id=>document.getElementById(id);
let snapshot,until,live=false,busy=false;
const stamp=n=>new Date(n).toLocaleTimeString('zh-TW',{hour12:false});
function error(message){$('error').hidden=!message;$('error').textContent=message||''}
function state(text){$('state').textContent=text;$('state').classList.toggle('on',live)}
function input(){
 const selected=snapshot?.rows.find(r=>r.ip===$('ip').value);
 $('optional').textContent=selected?.restricted?'必填':'選填';
 $('start').disabled=busy||!snapshot?.registered||!selected||!!(selected.restricted&&!$('ipad').value.trim());
 $('scope').textContent=!selected?'':selected.restricted?'已核准的指定介面。只接受本機與上方指定的 iPad。':$('ipad').value.trim()?'僅限教師主機與指定的 iPad。':'留空時限本機及相同子網，最多開放同一個 /24 網段。';
}
function setup(data){
 snapshot=data;
 $('school').textContent=data.registered?data.school+' · 此電腦已登記':'請先取得試辦主機專用登記檔。';
 $('enrol').hidden=data.registered;
 $('ip').replaceChildren(...data.rows.map(r=>new Option(r.name+' · '+r.ip,r.ip)));
 if(!data.rows.length)$('ip').add(new Option('未偵測到可用位址',''));
 $('offline').hidden=!!data.rows.length;
 state(data.rows.length?'等待啟動':'等待校內網路');input();
}
function view(on){
 live=on;$('setup').hidden=$('guide').hidden=on;
 $('stop').hidden=$('live').hidden=!on;
 if(!on){until=0;for(const id of ['cert','board'])$(id).removeAttribute('src')}
}
function tick(){
 const n=Math.max(0,Math.ceil((until-Date.now())/1000));
 $('expires').textContent=n?'下載碼剩餘 '+Math.floor(n/60)+' 分 '+String(n%60).padStart(2,'0')+' 秒':'請更新下載碼或使用公開憑證檔';
 $('cert').hidden=!n;$('certMissing').hidden=!!n;
}
function applyCertificate(r){
 until=r.until||0;if(r.certificate)$('cert').src=r.certificate;tick();
 if(r.failed)error('憑證上傳未完成。請檢查網路後按「更新下載碼」，或透過「顯示憑證檔」由資訊組安裝。');
}
async function execute(cmd){
 if(busy)return;busy=true;error('');
 state(({scan:'偵測中…',start:'準備 HTTPS…',stop:'停止中…',refresh:'更新下載碼…'})[cmd]||'處理中…');
 for(const b of document.querySelectorAll('button,input,select'))b.disabled=true;
 try{
  let r=await window.pilot.call(cmd,$('ip').value,$('ipad').value.trim());
  if(r.error)throw Error(r.error);
  if(cmd==='stop'){view(false);r=await window.pilot.call('scan');if(r.error)throw Error(r.error)}
  if(r.rows)setup(r);
  if(cmd==='start'){
   view(true);
   $('board').src=r.board;$('name').textContent=r.name;$('origin').textContent=r.origin;$('fingerprint').textContent=r.fingerprint;
   $('valid').textContent='有效至 '+new Date(r.expiry).toLocaleString('zh-TW');
   $('code').textContent='試辦班級代碼 '+r.code;
   $('network').textContent='HTTPS 已在教師主機驗證 · '+r.ip+' · 保持視窗開啟，關閉即停止';
   $('google').textContent=$('ntpc').textContent='待測試';
   applyCertificate(r);
  }
  if(cmd==='refresh')applyCertificate(r);
 }catch(e){error(e.message||'請稍後重試。')}
 finally{
  busy=false;for(const b of document.querySelectorAll('button,input,select'))b.disabled=false;
  input();state(live?'看板運作中':snapshot?.rows.length?'等待啟動':'等待校內網路');
 }
}
window.pilot.change(m=>{
 if(m.offline){view(false);state('已停止');error('網路或憑證已變更，看板已停止，請重新偵測。');return}
 if(['ntpc','google'].includes(m.provider))$(m.provider).textContent='已登入 '+stamp(m.at);
});
for(const cmd of ['scan','start','stop','refresh','file','enrol'])$(cmd).onclick=()=>execute(cmd);
$('ip').onchange=input;$('ipad').oninput=input;
setInterval(()=>{if(live)tick()},1000);
execute('scan');
