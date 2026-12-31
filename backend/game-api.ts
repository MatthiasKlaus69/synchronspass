import { env } from "cloudflare:workers";
export const dynamic = "force-dynamic";
const scenes:any = {
  restaurant:{id:'restaurant', title:'The Cook (1918)', url:'/media/restaurant.mp4', start:0, end:15},
  koffer:{id:'koffer', title:'The Kiss (1896)', url:'/media/koffer.mp4', start:0, end:13},
  orbit:{id:'orbit', title:'Cleopatra (1917)', url:'/media/orbit.mp4', start:0, end:15}
};
const fail=(message:string,status=400)=>Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
const result=(data:any)=>Response.json(data,{headers:{'Cache-Control':'no-store'}});
const token=()=>crypto.randomUUID().replaceAll('-','');
const roomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)), n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
const clean=(v:any,max=35)=>String(v||'').trim().slice(0,max);
const roomValid=(s:string)=>/^[A-HJ-NP-Z2-9]{8}$/.test(s);
const db=()=>env.DB!;
const bucket=()=>env.BUCKET!;
async function read(code:string){
  if(!roomValid(code)) return null;
  const row:any=await db().prepare('SELECT state,revision FROM rooms WHERE code=?').bind(code).first();
  if(!row)return null;
  return {r:JSON.parse(row.state),rev:row.revision};
}
// Alle Dateien, die ein Raum gerade noch braucht
const fileKeys=(r:any):string[]=>[r.scene?.key,...Object.values(r.takes||{}).map((x:any)=>x.key)].filter(Boolean);
async function update(code:string, action:(r:any)=>void){
  for(let i=0;i<12;i++){
    const row=await read(code);if(!row)throw Error('Spielraum nicht gefunden.');
    const before=fileKeys(row.r);
    action(row.r);row.r.active=Date.now();
    const out=await db().prepare('UPDATE rooms SET state=?,revision=revision+1 WHERE code=? AND revision=?').bind(JSON.stringify(row.r),code,row.rev).run();
    if(out.meta.changes===1){
      // Nicht mehr benoetigte Takes und Clips sofort loeschen
      const keep=new Set(fileKeys(row.r)),unused=before.filter(k=>!keep.has(k));
      if(unused.length)try{await bucket().delete(unused)}catch(e:any){console.error('cleanup',e?.message)}
      return row.r;
    }
  }
  throw Error('Gleichzeitige Änderung. Bitte erneut versuchen.');
}
function auth(r:any,t:string){const p=r.players.find((p:any)=>p.token===t);if(!p)throw Error('Bitte dem Raum erneut beitreten.');return p}
function host(r:any,p:any){if(r.host!==p.id)throw Error('Nur die Spielleitung kann das tun.')}
const AWAY=120000, EXPIRE=24*60*60*1000;
const away=(p:any)=>!!p?.seen&&Date.now()-p.seen>AWAY;
function removePlayer(r:any,id:string){
  r.players=r.players.filter((x:any)=>x.id!==id);
  if(!r.players.length)return;
  if(r.host===id)r.host=(r.players.find((x:any)=>!away(x))||r.players[0]).id;
  if(r.phase==='record'){
    delete r.takes[id];
    if(r.players.length<2){r.phase='lobby';r.takes={};}
    else if(r.players.every((x:any)=>r.takes[x.id]))startReview(r);
  }else if(r.phase==='review'&&r.players.every((x:any)=>r.votes[x.id]))r.phase='results';
}
// Raeume ohne Aktivitaet seit 24 Stunden samt Dateien loeschen (laeuft beim Erstellen neuer Raeume mit)
async function sweep(){
  try{
    const old:any=await db().prepare("SELECT code FROM rooms WHERE COALESCE(json_extract(state,'$.active'),created)<? LIMIT 10").bind(Date.now()-EXPIRE).all();
    for(const x of old.results)await clearRoom(x.code);
  }catch(e:any){console.error('sweep',e?.message)}
}
function safe(r:any,p:any){
  const scene=r.scene?{id:r.scene.id,title:r.scene.title,youtube:r.scene.youtube,url:r.scene.key?'/api/game/media?code='+r.code+'&token='+p.token+'&kind=clip':r.scene.url,start:r.scene.start,end:r.scene.end}:null;
  return {v:2,rating:!!r.rating,hostAway:away(r.players.find((x:any)=>x.id===r.host)),code:r.code,phase:r.phase,round:r.round,scene,host:r.host===p.id,me:p.id,myTake:!!r.takes[p.id],myVote:!!r.votes[p.id],players:r.players.map((x:any)=>({id:x.id,name:x.name,done:!!r.takes[x.id],voted:!!r.votes[x.id],host:x.id===r.host,away:away(x)})),
    takes: ['review','results'].includes(r.phase)?r.order.map((id:string,i:number)=>({id,label:'Take '+(i+1),mine:id===p.id,name:r.phase==='results'?(r.names?.[id]??r.players.find((x:any)=>x.id===id)?.name):undefined,votes:r.phase==='results'?Object.entries(r.votes).reduce((n:number,[voter,take]:any)=>take===id?n+(r.rating?(r.points?.[voter]||1):1):n,0):undefined,url:'/api/game/media?code='+r.code+'&token='+p.token+'&kind=take&id='+id})):[]};
}
// Zu zweit entscheiden Sterne statt Stimmen, sonst stuende es immer 1:1
function startReview(r:any){r.phase='review';r.rating=r.players.length===2;r.points={};r.names=Object.fromEntries(r.players.map((x:any)=>[x.id,x.name]));r.order=Object.keys(r.takes);for(let i=r.order.length-1;i>0;i--){let j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[r.order[i],r.order[j]]=[r.order[j],r.order[i]];}}
async function clearRoom(code:string){let cursor: string|undefined;do{const items=await bucket().list({prefix:'rooms/'+code+'/',cursor});if(items.objects.length)await bucket().delete(items.objects.map((x:any)=>x.key));cursor=items.truncated?items.cursor:undefined;}while(cursor);await db().prepare('DELETE FROM rooms WHERE code=?').bind(code).run();}
// Laedt einen Film fuer die Spielleitung, wenn dessen Webseite keinen Browserabruf erlaubt.
const MAX_CLIP=45*1024*1024;
function publicUrl(v:any,base?:string){
  let u:URL;try{u=new URL(String(v||''),base)}catch{throw Error('Das ist kein gültiger Link.')}
  const h=u.hostname.toLowerCase().replace(/\.$/,'');
  // Nur oeffentliche https-Adressen: keine IPs, Ports, Zugangsdaten oder internen Namen
  if(u.protocol!=='https:'||u.port||u.username||u.password||!h.includes('.')||h.startsWith('[')||/^[\d.]+$/.test(h)||/\.(local|internal|localhost|lan|home|arpa)$/.test(h))throw Error('Dieser Link ist nicht erlaubt.');
  return u;
}
async function fetchVideo(link:any){
  let u=publicUrl(link),res:Response|undefined;
  for(let i=0;i<5;i++){
    try{res=await fetch(u.href,{redirect:'manual',headers:{Accept:'video/*'},signal:AbortSignal.timeout(60000)})}catch{throw Error('Die Webseite des Films ist nicht erreichbar.')}
    const next=res.status>=300&&res.status<400?res.headers.get('Location'):null;
    if(!next)break;
    await res.body?.cancel();u=publicUrl(next,u.href);res=undefined;
  }
  if(!res)throw Error('Der Link leitet zu oft weiter.');
  const type=(res.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  const reject=async(m:string)=>{await res!.body?.cancel();throw Error(m)};
  if(!res.ok||!res.body)await reject('Der Film wurde unter diesem Link nicht gefunden (Fehler '+res.status+').');
  if(!/^video\/|^(application|binary)\/octet-stream$/.test(type))await reject('Unter diesem Link liegt keine Videodatei. Bitte den direkten Link zur MP4- oder WebM-Datei verwenden.');
  const size=Number(res.headers.get('Content-Length')||0);
  if(size>MAX_CLIP)await reject('Der Film ist größer als 45 MB. Bitte eine kleinere Version verwenden.');
  let got=0;
  const limited=res.body!.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({transform(chunk,c){got+=chunk.byteLength;if(got>MAX_CLIP)c.error(Error('Datei zu groß.'));else c.enqueue(chunk)}}));
  const headers=new Headers({'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'attachment'});
  if(size&&!res.headers.has('Content-Encoding'))headers.set('Content-Length',String(size));
  return new Response(limited,{headers});
}
async function api(request:Request,context:any){
 try{
  const action=(await context.params).action;
  const url=new URL(request.url);
  if(action==='media'){
    const code=url.searchParams.get('code')||'',t=url.searchParams.get('token')||'';
    const row=await read(code);if(!row)return fail('Raum nicht gefunden.',404);
    const p=auth(row.r,t),r=row.r;
    const key=url.searchParams.get('kind')==='clip'?r.scene?.key:((['review','results'].includes(r.phase)||url.searchParams.get('id')===p.id)?r.takes[url.searchParams.get('id')||'']?.key:null);
    if(!key)return fail('Datei nicht gefunden.',404);
    const object=await bucket().get(key,{range:request.headers});
    if(!object)return fail('Datei nicht gefunden.',404);
    const headers=new Headers();object.writeHttpMetadata(headers);headers.set('Cache-Control','private, no-store');headers.set('Accept-Ranges','bytes');headers.set('Referrer-Policy','no-referrer');
    let status=200;
    if(request.headers.has('Range')&&object.range&&'offset' in object.range&&'length' in object.range&&typeof object.range.offset==='number'&&typeof object.range.length==='number'){const {offset,length}=object.range;headers.set('Content-Range','bytes '+offset+'-'+(offset+length-1)+'/'+object.size);headers.set('Content-Length',String(length));status=206;}
    else headers.set('Content-Length',String(object.size));
    return new Response(object.body,{status,headers});
  }
  if(action==='state'){
    const row=await read(url.searchParams.get('code')||'');if(!row)return fail('Spielraum nicht gefunden.',404);
    const t=url.searchParams.get('token')||'',p=auth(row.r,t);
    if(Date.now()-(p.seen||0)<30000)return result(safe(row.r,p));
    const r=await update(row.r.code,(r:any)=>{auth(r,t).seen=Date.now()});return result(safe(r,auth(r,t)));
  }
  if(request.method!=='POST')return fail('Methode nicht erlaubt.',405);
  if(action==='upload'||action==='take'){
    const code=url.searchParams.get('code')||'',t=url.searchParams.get('token')||'';
    const row=await read(code);if(!row)return fail('Raum nicht gefunden.',404);
    const r=row.r,p=auth(r,t),type=request.headers.get('Content-Type')||'';
    const max=action==='upload'?45*1024*1024:6*1024*1024;
    if(action==='upload'){host(r,p);if(r.phase!=='lobby')throw Error('Die Runde läuft bereits.');if(!type.startsWith('video/'))throw Error('Bitte eine Videodatei auswählen.');}
    else{if(r.phase!=='record')throw Error('Die Aufnahmephase ist beendet.');if(!/^(audio|video)\//.test(type))throw Error('Ungültige Audioaufnahme.');}
    if(Number(request.headers.get('Content-Length')||0)>max)throw Error('Datei zu groß.');
    const data=await request.arrayBuffer();if(!data.byteLength||data.byteLength>max)throw Error('Datei ist leer oder zu groß.');
    const key='rooms/'+code+'/'+action+'/'+token();
    await bucket().put(key,data,{httpMetadata:{contentType:type}});
    let newr;
    try {
      newr=await update(code,(r:any)=>{
        const player=auth(r,t);
        if(action==='upload'){
          host(r,player);if(r.phase!=='lobby')throw Error('Die Runde läuft bereits.');
          const start=Math.max(0,Number(url.searchParams.get('start'))||0),end=Number(url.searchParams.get('end'))||15;
          if(end<=start||end-start>90)throw Error('Bitte einen Ausschnitt von maximal 90 Sekunden wählen.');
          r.scene={id:'custom',title:clean(url.searchParams.get('title'),70)||'Eigene Szene',key,start,end};
        }else{
          if(r.phase!=='record'||r.round!==row.r.round)throw Error('Diese Runde ist beendet.');
          r.takes[player.id]={key,type};
          if(r.players.every((x:any)=>r.takes[x.id]))startReview(r);
        }
      });
    }catch(e){await bucket().delete(key);throw e;}
    return result(safe(newr,auth(newr,t)));
  }
  const body:any=await request.json(),name=clean(body.name,24);
  if(action==='create'){
    if(!name)throw Error('Bitte deinen Namen eingeben.');
    const p={id:token(),name,token:token(),seen:Date.now()};
    await sweep();
    for(let i=0;i<5;i++){const code=roomCode(),r={code,active:Date.now(),host:p.id,players:[p],phase:'lobby',round:1,scene:scenes.restaurant,takes:{},votes:{},order:[]};
      const out=await db().prepare('INSERT OR IGNORE INTO rooms(code,state,created) VALUES(?,?,?)').bind(code,JSON.stringify(r),Date.now()).run();if(out.meta.changes===1)return result({token:p.token,state:safe(r,p)});
    }throw Error('Raum konnte nicht erstellt werden.');
  }
  const code=clean(body.code).toUpperCase(),t=String(body.token||'');
  if(action==='join'){
    if(!name)throw Error('Bitte deinen Namen eingeben.');
    const p={id:token(),name,token:token(),seen:Date.now()};
    const r=await update(code,r=>{if(r.phase!=='lobby')throw Error('Eine Runde läuft schon. Warte auf die nächste Runde.');if(r.players.length>=12)throw Error('Dieser Raum ist voll.');r.players.push(p);});
    return result({token:p.token,state:safe(r,p)});
  }
  if(action==='fetch'){const row=await read(code);if(!row)return fail('Raum nicht gefunden.',404);host(row.r,auth(row.r,t));if(row.r.phase!=='lobby')throw Error('Die Runde läuft bereits.');return await fetchVideo(body.url);}
  if(action==='leave'){
    let empty=false;
    await update(code,(r:any)=>{removePlayer(r,auth(r,t).id);empty=!r.players.length});
    if(empty)await clearRoom(code);
    return result({left:true});
  }
  if(action==='close'){const row=await read(code);if(!row)return fail('Raum nicht gefunden.',404);host(row.r,auth(row.r,t));await clearRoom(code);return result({closed:true});}
  const r=await update(code,(r:any)=>{
    const p=auth(r,t);
    if(action==='select'){host(r,p);if(r.phase!=='lobby'||!scenes[body.scene])throw Error('Szene kann nicht gewählt werden.');r.scene=scenes[body.scene];}
    else if(action==='youtube'){
      // YouTube-Szene: gespeichert wird nur die Video-ID, abgespielt wird im YouTube-Player
      host(r,p);if(r.phase!=='lobby')throw Error('Die Runde läuft bereits.');
      const id=String(body.video||''),start=Number(body.start),end=Number(body.end);
      if(!/^[\w-]{11}$/.test(id))throw Error('Das ist kein gültiger YouTube-Link.');
      if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end-start>90)throw Error('Bitte einen Ausschnitt von maximal 90 Sekunden wählen.');
      r.scene={id:'custom',youtube:id,title:clean(body.title,70)||'YouTube-Film',start,end};
    }
    else if(action==='start'){host(r,p);if(r.phase!=='lobby'||!r.scene||r.players.length<2)throw Error('Mindestens zwei Personen werden benötigt.');r.phase='record';r.takes={};r.votes={};r.order=[];}
    else if(action==='review'){host(r,p);if(r.phase!=='record'||Object.keys(r.takes).length<2)throw Error('Mindestens zwei Takes werden benötigt.');startReview(r);}
    else if(action==='vote'){
      if(r.phase!=='review'||!Object.hasOwn(r.takes,String(body.take))||body.take===p.id||r.votes[p.id])throw Error('Diese Stimme ist nicht möglich.');
      r.votes[p.id]=body.take;
      if(r.rating){const n=Math.round(Number(body.points)||1);r.points[p.id]=Math.min(5,Math.max(1,n));}
      if(r.players.every((x:any)=>r.votes[x.id]))r.phase='results';
    }
    else if(action==='results'){host(r,p);if(r.phase!=='review')throw Error('Keine Abstimmung geöffnet.');r.phase='results';}
    else if(action==='kick'){host(r,p);if(body.player===p.id||!r.players.some((x:any)=>x.id===body.player))throw Error('Diese Person kann nicht entfernt werden.');removePlayer(r,body.player);}
    else if(action==='claim'){if(!away(r.players.find((x:any)=>x.id===r.host)))throw Error('Die Spielleitung ist noch da.');r.host=p.id;}
    else if(action==='next'){host(r,p);if(r.phase!=='results'&&r.phase!=='record'&&r.phase!=='review')throw Error('Noch keine Runde.');r.round++;r.phase='lobby';r.takes={};r.votes={};r.order=[];}
    else throw Error('Unbekannte Aktion.');
  });
  return result(safe(r,auth(r,t)));
 }catch(e:any){console.error('game api',e?.message);return fail(e?.message||'Ein Fehler ist aufgetreten.');}
}
// GitHub Pages serves the UI; room credentials are supplied per request.
const PAGES_ORIGIN = 'https://matthiasklaus69.github.io';
function corsHeaders(req:Request, headers?:HeadersInit) {
  const next = new Headers(headers);
  next.append('Vary', 'Origin');
  if (req.headers.get('Origin') === PAGES_ORIGIN) {
    next.set('Access-Control-Allow-Origin', PAGES_ORIGIN);
    next.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    next.set('Access-Control-Allow-Headers', 'Content-Type, Range');
    next.set('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');
    next.set('Access-Control-Max-Age', '600');
  }
  return next;
}
async function corsApi(req:Request, context:any) {
  const response = await api(req,context);
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:corsHeaders(req,response.headers)});
}
export async function OPTIONS(req:Request) {
  if (req.headers.get('Origin') !== PAGES_ORIGIN) return new Response(null,{status:403,headers:corsHeaders(req)});
  return new Response(null,{status:204,headers:corsHeaders(req)});
}
export async function GET(req:Request, context:any){return corsApi(req,context)}
export async function POST(req:Request, context:any){return corsApi(req,context)}

