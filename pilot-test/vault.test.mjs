import test from 'node:test';
import assert from 'node:assert/strict';
import {boardBackup} from '../.local/board/src/server/board-backup.mjs';
import {hash} from '../.local/board/src/server/database.mjs';
test('Pad 僅列出本人私有單板 ZIP，分段讀取再次核對授權及版本',async()=>{
  const f={name:'科學-20261223-1.zip',id:'private_id',ownedByMe:true,version:'1',mimeType:'application/zip',size:'3',
    appProperties:{teacher:hash('teacher'),mypadBoardBackup:'1'}};
  const drive={store:{directory:'data',record:()=>[]},teacher:()=>({sub:'teacher'}),grant:()=>true,
    access:async()=>({connectionId:'1'}),assertCurrent(){},async request(g,resource,opts){
      if(resource.startsWith('files?'))return Response.json({files:[f,{...f,shared:true},{...f,appProperties:{}},{...f,trashed:true}]});
      if(!opts)return Response.json(f);
      assert.equal(opts.headers.Range,'bytes=1-2');
      return new Response('BC',{status:206,headers:{'content-range':'bytes 1-2/3'}});
    }};
  const call=input=>boardBackup(drive,'token','',input);
  const {files}=await call({action:'list'});
  assert.equal(files.length,1);
  const input={...files[0],action:'read',offset:1};
  assert.equal((await call(input)).base64,'QkM=');
  await assert.rejects(call({...input,version:'0'}));
  f.shared=true;
  await assert.rejects(call(input));
  f.shared=false;
  f.appProperties.teacher=hash('other');
  await assert.rejects(call(input));
  drive.access=async()=>{throw Error('offline')};
  assert.match((await call({action:'list'})).warning,/Drive/);
});


test('OPS-03 看板資料只有備份與匯入看板，整機控制不在齒輪內', async () => {
  const { readFileSync } = await import('node:fs');
  const read = name => readFileSync(new URL('../.local/board/src/web/' + name, import.meta.url), 'utf8');
  const html = read('Index.html');
  const panel = html.match(/<dialog id="padOptions"[\s\S]*?<\/dialog>/)?.[0];
  assert.ok(panel);
  assert.deepEqual([...panel.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map(m => m[1]), ['關閉', '備份看板', '匯入看板']);
  assert.doesNotMatch(panel, /整機|主機|Server|全部看板|hostPrefix|teacherDrive/i);
  assert.match(panel, /MyPad\/Pad/);
  const js = read('board-backup-client.js');
  assert.doesNotMatch(js, /saveHostBackup|loadHostBackup|hostOptions|teacherDriveDialog/);
  assert.doesNotMatch(js, /hostsave|hostload|整機/);
  assert.match(html, /id="teacherDriveBackups"/);
});
