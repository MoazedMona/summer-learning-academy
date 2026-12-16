/* Opt-in family summary sync. Learning history remains local and unchanged. */
window.AcademySync = (() => {
  'use strict';
  const KEY = 'summer-academy-family-link-v1';
  const kids = { rayan: { id: 1, prefix: 'J', name: 'Rayan' }, radin: { id: 2, prefix: 'S', name: 'Radin' } };
  const permitted = {rayan:['memory','juniorMath','reading','writing','brain'],radin:['memory','seniorMath','physics','chemistry','biology','earth','social','reading','brain']};
  const h = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cfg = window.ACADEMY_SYNC_CONFIG || {};
  const configured = Boolean(/^https:\/\/[^/]+$/.test(cfg.url || '') && cfg.publishableKey);
  const validCode = (code, prefix) => new RegExp('^SLA-' + prefix + '-[0-9a-f]{64}$').test(code);
  const codeFor = prefix => 'SLA-' + prefix + '-' + Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2,'0')).join('');
  const now = () => new Date().toLocaleString('en-NZ', {dateStyle:'medium',timeStyle:'short'});
  const initial = {device: null, parent: null, child: {}, generated: null, lastUpload: {}, partialReading: false};
  let settings = initial;
  try { const saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved && typeof saved === 'object') settings = {...initial,...saved,child:saved.child || {},lastUpload:saved.lastUpload || {}}; } catch {}
  let data = null, currentProfile = () => null, refresh = () => {}, rows = [], notice = '', busy = false, revealed = false, qrKey = null, pendingLink = null, onOpenPairing = () => {};
  const qrCache=new Map();
  let scheduled = null, running = false, dirty = new Set(), revisions = {}, lastTry = 0, lastRead = null, readError = '', reading = false, refreshedFor = null;
  const uploadError = {};
  let refreshStatus = () => {};
  const save = next => { try { localStorage.setItem(KEY, JSON.stringify(next)); settings = next; return true; } catch { notice = 'Could not save the family link on this device. Browser storage is unavailable.'; return false; } };
  const ensureDevice = () => {
    if (typeof settings.device === 'string' && /^[0-9a-f-]{36}$/.test(settings.device)) return settings.device;
    const device = crypto.randomUUID();
    if (!save({...settings, device})) throw Error('Device storage is unavailable.');
    return device;
  };
  async function rpc(name, args) {
    if (!configured) throw Error('Online sync is awaiting database setup. Your local history is safe.');
    const controller = new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try {
      const res = await fetch(cfg.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{'apikey':cfg.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(args),signal:controller.signal,cache:'no-store'});
      if(!res.ok) throw Error(res.status===429?'Too many requests. Please try again in a moment.':'Could not connect to family progress. Check the code and your connection.');
      return await res.json();
    } catch(e) {
      if(e?.name==='AbortError')throw Error('Connection timed out. Learning is still saved locally.');
      throw e;
    } finally {clearTimeout(timer)}
  }
  function summary(profile,includeSeniorReading=true) {
    const obj = data?.()?.[profile] || {}, out = {version:1,total:0,independent:0,supported:0,review:0,needsPractice:0,subjects:{},days:{},skills:{}};
    const hs = Array.isArray(obj.history) ? obj.history : [];
    for(const r of hs) {
      if(!r || !permitted[profile]?.includes(r.subject)||(!includeSeniorReading&&profile==='radin'&&r.subject==='reading'))continue;
      out.total++;
      const outcome=typeof learningOutcome==='function'?learningOutcome(r):r.status;
      const status=outcome==='Independent'?'independent':outcome==='Supported'?'supported':outcome==='Parent review'?'review':'needsPractice';
      out[status]++;
      const sub=out.subjects[r.subject] || (out.subjects[r.subject]={total:0,independent:0,supported:0,review:0,needsPractice:0});
      sub.total++;sub[status]++;
      if(typeof r.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date))out.days[r.date]=(out.days[r.date]||0)+1;
    }
    out.days = Object.fromEntries(Object.entries(out.days).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,60));
    for(const [key,state] of Object.entries(obj.skills||{})){
      if(!state||!Number.isFinite(Number(state.level)))continue;
      const split=key.indexOf('::');if(split<1)continue;
      const subject=key.slice(0,split),topic=key.slice(split+2);
      if(!out.subjects[subject]||!topic||topic.length>100||typeof topicList!=='function'||!topicList(subject,profile==='radin').includes(topic))continue;
      (out.skills[subject]||(out.skills[subject]={}))[topic]={level:Math.max(1,Math.min(4,Math.round(Number(state.level)))),practice:Boolean(state.practice),mastered:Boolean(state.mastered)};
    }
    return out;
  }
  async function uploadSummary(profile, token, device) {
    const full=summary(profile);
    const args={p_token:token,p_profile:kids[profile].id,p_device:device,p_summary:full};
    const ok=await rpc('academy_upload',args);
    if(ok===true)return {ok:true,partial:false,total:full.total};
    if(profile==='radin'&&full.subjects.reading?.total){
      const compatible=summary(profile,false);
      const retry=await rpc('academy_upload',{...args,p_summary:compatible});
      if(retry===true)return {ok:true,partial:true,total:compatible.total};
    }
    return {ok:false,partial:false,total:0};
  }
  function markDirty(profile) {
    if(!settings.child[profile])return;
    dirty.add(profile);revisions[profile]=(revisions[profile]||0)+1;
    clearTimeout(scheduled);scheduled=setTimeout(flush,2000);
  }
  async function flush() {
    if(!configured||running||!dirty.size)return;
    if(!navigator.onLine){for(const k of dirty)uploadError[k]='Offline — reconnect to upload.';refreshStatus();return;}
    running=true;lastTry=Date.now();
    try {
      for (const profile of Array.from(dirty)) {
        const token=settings.child[profile];if(!token){dirty.delete(profile);continue}
        const revision=revisions[profile], device=ensureDevice();
        try {
          const result=await uploadSummary(profile,token,device);
          if(!result.ok)throw Error('Upload rejected. Check the family connection or pair using the correct original learning app.');
          if(revisions[profile]===revision)dirty.delete(profile);
          save({...settings,lastUpload:{...settings.lastUpload,[profile]:now()},partialReading:profile==='radin'?result.partial:settings.partialReading});delete uploadError[profile];
        } catch(e) { uploadError[profile]=e.message; }
      }
    } finally {running=false;refreshStatus();if(dirty.size&&navigator.onLine){clearTimeout(scheduled);scheduled=setTimeout(flush,15000)}}
  }
  async function pull() {
    const token=settings.parent;
    if(!token)throw Error('Connect the parent dashboard first.');
    if(reading)return;
    reading=true;refreshStatus();
    try {
      const result=await rpc('academy_read',{p_token:token});
      if(settings.parent!==token)return;
      if(!Array.isArray(result))throw Error('Parent code is invalid or the link has been revoked.');
      rows=result;lastRead=now();readError='';refreshedFor=token;
    } catch(e){if(settings.parent===token)readError=e.message;throw e}
    finally{reading=false;refreshStatus()}
  }
  function autoPull(){if(configured&&settings.parent&&!busy)pull().catch(()=>{})}
  // QR links carry the credentials only in the URL fragment. The fragment is
  // stripped immediately when opened; pairing requires an explicit tap.
  const baseLink=()=>location.origin+location.pathname;
  function pairingValue(k) {
    if(k==='parent')return settings.parent;
    if(k==='family')return settings.parent&&settings.generated&&[settings.parent,settings.generated.rayan,settings.generated.radin].every(Boolean)?[settings.parent,settings.generated.rayan,settings.generated.radin].join('.'):null;
    return settings.generated?.[k]||null;
  }
  function pairingLink(k){const v=pairingValue(k);return v?baseLink()+'#academy-pair='+v:''}
  function parseLink(hash) {
    if(!hash.startsWith('#academy-pair='))return null;
    const parts=hash.slice(14).split('.');
    if(parts.length===3&&validCode(parts[0],'P')&&validCode(parts[1],'J')&&validCode(parts[2],'S'))
      return {kind:'parent',code:parts[0],generated:{rayan:parts[1],radin:parts[2]},bundle:parts.join('.')};
    if(parts.length!==1)return null;
    const code=parts[0];
    if(validCode(code,'P'))return {kind:'parent',code};
    if(validCode(code,'J'))return {kind:'child',code,profile:'rayan'};
    if(validCode(code,'S'))return {kind:'child',code,profile:'radin'};
    return null;
  }
  function consumeLink(){
    if(!location.hash.startsWith('#academy-pair='))return;
    pendingLink=parseLink(location.hash);
    try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
    if(pendingLink){notice='QR code received. Confirm the connection below.';onOpenPairing(pendingLink.profile||currentProfile()||'rayan')}
    else {notice='This pairing link is not valid. Ask for a new QR code.';onOpenPairing(currentProfile()||'rayan')}
  }
  async function copyPrivate(value){
    if(!value)throw Error('This pairing code is not available on this device.');
    try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);return}}catch{}
    const t=document.createElement('textarea');t.value=value;t.setAttribute('readonly','');t.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';document.body.appendChild(t);t.focus();t.select();t.setSelectionRange(0,t.value.length);const ok=document.execCommand('copy');t.remove();if(!ok)throw Error('Clipboard unavailable. Show the text and copy it manually.');
  }
  function qrGraphic(k){
    const link=pairingLink(k);if(!link)return '';
    if(typeof window.AcademyQR!=='function')return '<p class="muted">QR unavailable. Use Copy code.</p>';
    if(!qrCache.has(link)){try{qrCache.set(link,window.AcademyQR(link))}catch{return '<p class="muted">QR unavailable. Use Copy code.</p>'}}
    return '<div class="pair-qr">'+qrCache.get(link)+'</div><p class="muted">Scan with the camera on the receiving device, then confirm the connection. Keep this QR private.</p>';
  }
  function pairCard(k,title,desc){
    const value=pairingValue(k);if(!value)return '';
    const qk=k==='parent'&&pairingValue('family')?'family':k;
    return '<div class="pair-card"><strong>'+h(title)+'</strong><p class="muted">'+h(desc)+'</p><div class="row">'+button('qr:'+qk,qrKey===qk?'Hide QR':'Show QR','primary')+button('copy:'+k,'Copy code')+(qk==='family'?button('copyLink:family','Copy family link'):'')+'</div>'+(qrKey===qk?qrGraphic(qk):'')+'</div>';
  }
  const button = (action,label,cls='outline') => '<button class="'+cls+'" data-sync="'+action+'">'+h(label)+'</button>';
  const labels = {memory:'Memory',juniorMath:'Maths',reading:'English & Comprehension',writing:'Writing',brain:'Brain challenge',seniorMath:'Maths',physics:'Physics',chemistry:'Chemistry',biology:'Biology',earth:'Earth & Space',social:'Social Science'};
  function remoteCard(profile) {
    const records=refreshedFor===settings.parent?rows.filter(x=>Number(x.profile)===kids[profile].id):[];
    const title=kids[profile].name, year=profile==='rayan'?'Years 5–6':'Years 9–10';
    const top='<div class="learner-heading"><div class="learner-avatar '+profile+'">'+(profile==='rayan'?'⚽':'🚀')+'</div><div class="grow"><h3>'+title+'</h3><span class="muted">'+year+'</span></div>';
    if(!records.length)return '<section class="learner-card">'+top+'<span class="sync-pill waiting">'+(reading?'Checking…':!settings.parent?'Not connected':readError?'Check connection':!lastRead?'Checking…':'Not received')+'</span></div><div class="learner-empty"><strong>'+(settings.parent?'No uploaded results yet':'Connect your parent view')+'</strong><p class="muted">'+(settings.parent?'On '+title+'’s original learning app, open Parent dashboard and tap Sync now.':'Pair this parent device to see '+title+'’s results.')+'</p></div></section>';
    const latest=records.reduce((best,x)=>Number(x.summary?.total||0)>Number(best.summary?.total||0)?x:best,records[0]), a=latest.summary||{}, d=new Date(), day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    const total=Number(a.total||0), independent=Number(a.independent||0), rate=total?Math.round(independent/total*100)+'%':'—';
    return '<section class="learner-card">'+top+'<span class="sync-pill '+(readError?'waiting':'good')+'">'+(readError?'Last known':total?'Synced':'Paired · no answers')+'</span></div><div class="family-metrics"><div><span>Completed</span><b>'+h(total)+'</b></div><div><span>Today</span><b>'+h(a.days?.[day]||0)+'</b></div><div><span>Independent</span><b>'+h(rate)+'</b></div></div><div class="outcomes"><span>'+h(independent)+' independent</span><span>'+h(a.supported??0)+' with help</span><span>'+h(a.review??0)+' for review</span><span>'+h(a.needsPractice??0)+' needs practice</span></div>'+(total?'':'<div class="note">The connection worked, but this copy of the app has no answers. If '+title+' already studied, pair inside the original Home Screen app or browser instead.</div>')+'<p class="muted">Last upload: '+h(new Date(latest.updated_at).toLocaleString('en-NZ',{dateStyle:'medium',timeStyle:'short'}))+(records.length>1?' · Showing the device with the most recorded answers, to avoid double-counting.':'')+'</p><h4>Subject progress</h4>'+permitted[profile].map(k=>{const sub=a.subjects?.[k], count=Number(sub?.total||0), good=Number(sub?.independent||0), skills=Object.entries(a.skills?.[k]||{});return '<div class="subject-row"><div class="row"><strong class="grow">'+h(labels[k]||k)+'</strong><span class="muted">'+(profile==='radin'&&k==='reading'&&!sub?'No English results received':h(count)+' completed')+'</span></div><div class="bar"><i style="width:'+(count?Math.min(100,good/count*100):0)+'%"></i></div>'+(skills.length?'<details><summary>Topic levels</summary><div class="filter">'+skills.map(([t,st])=>'<span class="badge">'+h(t)+' · L'+h(st.level)+(st.practice?' · Practise':st.mastered?' · Mastered':'')+'</span>').join('')+'</div></details>':'')+'</div>'}).join('')+'</section>';
  }
  function remotePanel(){
    return '<div class="dashboard-connection"><div><span class="sync-pill '+(settings.parent?(readError?'waiting':'good'):'waiting')+'">'+(settings.parent?'Parent view connected':'Parent view not connected')+'</span><p class="muted">'+(readError?'Unable to refresh: '+h(readError):reading?'Checking online progress…':settings.parent?(lastRead?'Last checked: '+h(lastRead):'Waiting for first refresh…'):'Connect once to see both children here.')+'</p></div>'+(settings.parent?button('refresh','↻ Refresh results','primary'):'')+'</div><div class="family-grid">'+remoteCard('rayan')+remoteCard('radin')+'</div>';
  }
  function deviceStatus(profile){
    const count=summary(profile).total, connected=Boolean(settings.child[profile]);
    return '<div class="device-info"><span class="sync-pill '+(connected?(uploadError[profile]?'waiting':'good'):'waiting')+'">'+(connected?(uploadError[profile]?'Sync problem':'Paired'):'Not paired here')+'</span><p><strong>'+count+'</strong> answers saved in this app.</p>'+(connected?'<p class="muted">'+(uploadError[profile]?h(uploadError[profile]):dirty.has(profile)?'Upload pending…':'Last upload: '+h(settings.lastUpload[profile]||'waiting for sync'))+'</p>':'')+(connected&&profile==='radin'&&settings.partialReading?'<p class="muted warning">English answers are saved here. Other subjects sync normally; English summaries need the database update.</p>':'')+(connected&&!count?'<p class="muted warning">If there should be earlier answers, this may be a different browser from the original learning app.</p>':'')+'</div>';
  }
  function deviceCard(profile){
    const kid=kids[profile];
    return '<section class="pair-card"><strong>'+kid.name+'’s learning device</strong><div id="device-status-'+profile+'">'+deviceStatus(profile)+'</div>'+(settings.child[profile]?'<div class="row">'+button('upload:'+profile,'Sync now','primary')+button('forgetChild:'+profile,'Disconnect this device')+'</div>':'<label>Learning-device code<input id="syncChild-'+profile+'" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="SLA-'+kid.prefix+'-…"></label>'+button('pairChild:'+profile,'Pair '+kid.name+'’s device','primary'))+'</section>';
  }
  function panel(profile) {
    if(!configured)return '<article class="card sync-card"><h2>Family progress</h2><p>Online sync is awaiting setup. All practice stays saved on this device.</p></article>';
    const parent=settings.parent;
    let body='<article class="card sync-card"><h2>Family progress</h2><p class="muted">Both learners, all synced results in one place. Written answers and reasoning stay on each learner’s device.</p>';
    if(notice)body+='<div class="note" role="status">'+h(notice)+'</div>';
    if(pendingLink){
      const isChild=pendingLink.kind==='child', name=isChild?kids[pendingLink.profile].name:'Parent';
      const count=isChild?summary(pendingLink.profile).total:0;
      body+='<div class="pair-incoming"><strong>'+h(name)+' pairing ready</strong><p>'+ (isChild?'This browser has '+h(count)+' saved answers for '+h(name)+'. If you normally study in an iPad Home Screen app and these counts look wrong, copy the code and paste it into that original app instead.':'Connect your private parent dashboard on this device'+(pendingLink.generated?' and keep the two learner codes here.':'.'))+'</p><div class="row">'+button('acceptLink',isChild?'Pair this device':'Connect parent view','primary')+button('copyIncoming',pendingLink.bundle?'Copy family link instead':'Copy code instead')+button('cancelLink','Cancel')+'</div></div>';
    }
    body+='<div id="family-results">'+remotePanel()+'</div>';
    if(parent) {
      body+='<div class="spaced"><strong>Private family pairing</strong><p class="muted">No typing needed. Scan a QR code or tap Copy code. Only share each learner’s code with their own iPad.</p>'+button('toggleCodes',revealed?'Hide pairing options':'Show codes & QR');
      if(revealed){
        body+=pairCard('parent','Your parent phone',settings.generated?'Scan on your own phone to transfer parent access AND both learner codes.':'Scan on your own device to connect parent access.');
        body+=pairCard('rayan','Rayan’s iPad','Scan with Rayan’s device, or copy his learning-device code.');
        body+=pairCard('radin','Radin’s iPad','Scan with Radin’s device, or copy his learning-device code.');
        if(!settings.generated)body+='<p class="muted">Learner codes are on the device where you originally set up the family. Open its parent dashboard to transfer them here via the parent QR.</p>';
        body+='<details><summary>Show code text (manual backup)</summary>'+['parent','rayan','radin'].filter(k=>pairingValue(k)).map(k=>'<label>'+h(k==='parent'?'Parent':kids[k].name)+'<input class="sync-code" readonly value="'+h(pairingValue(k))+'"></label>').join('')+'</details>';
      }
      body+='</div>';
      body+='<details><summary>Manage family connection</summary><div class="row">'+button('forgetParent','Disconnect parent')+button('erase','Delete online summaries')+'</div></details>';
    } else {
      body+='<details><summary>Set up a new family link</summary><p class="muted">Enter the one-time setup code. This device generates your private parent code and the boys’ individual pairing codes.</p><label>Setup code<input id="syncSetup" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="SLA-A-…"></label>'+button('activate','Set up family','primary')+'</details><label>Parent code<input id="syncParent" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="SLA-P-…"></label>'+button('pairParent','Connect parent view','primary');
    }
    body+='<details class="device-settings" '+((pendingLink?.kind==='child'||Object.keys(settings.child).length||!parent)?'open':'')+'><summary>Learning device connections</summary><p class="muted">On each child’s original learning app, pair their own profile. If already paired, tap Sync now and check the saved answer count.</p><div class="family-grid">'+deviceCard('rayan')+deviceCard('radin')+'</div></details>';
    return body+'</article>';
  }
  async function action(name) {
    if(busy||!configured)return;
    let profile=currentProfile()||'rayan';
    if(/^(pairChild|upload|forgetChild):(?:rayan|radin)$/.test(name)){const parts=name.split(':');name=parts[0];profile=parts[1]}
    if(name==='acceptLink'&&pendingLink?.kind==='child')profile=pendingLink.profile;
    const kid=kids[profile];
    const val=id=>(document.getElementById(id)?.value||'').trim();
    if(name==='toggleCodes'){revealed=!revealed;qrKey=null;qrCache.clear();refresh();return}
    if(name.startsWith('qr:')){const k=name.slice(3);qrKey=qrKey===k?null:k;refresh();return}
    if(name==='cancelLink'){pendingLink=null;notice='Pairing cancelled.';refresh();return}
    if(name.startsWith('copy:')||name.startsWith('copyLink:')||name==='copyIncoming'){
      try{
        const value=name==='copyIncoming'?(pendingLink?.bundle?baseLink()+'#academy-pair='+pendingLink.bundle:pendingLink?.code):name.startsWith('copyLink:')?pairingLink(name.slice(9)):pairingValue(name.slice(5));
        await copyPrivate(value);notice='Copied. Paste it privately on the receiving device.';
      }catch(e){notice=e.message}refresh();return;
    }
    const useLink=name==='acceptLink'&&pendingLink?pendingLink:null;
    if(useLink){name=useLink.kind==='child'?'pairChild':'pairParent';if(name==='pairParent'&&settings.parent&&settings.parent!==useLink.code&&!confirm('Replace the parent connection on this device? Local learning history stays unchanged.'))return;}
    if(name==='forgetParent'){if(confirm('Disconnect the parent view on this device? Your online summaries remain available with the parent code.')){save({...settings,parent:null,generated:null});rows=[];lastRead=null;readError='';refreshedFor=null;revealed=false;qrKey=null;qrCache.clear();notice='Parent view disconnected.';refresh()}return}
    if(name==='forgetChild'){if(confirm('Disconnect online syncing on this device? Local learning history is unchanged.')){const child={...settings.child};delete child[profile];dirty.delete(profile);delete uploadError[profile];save({...settings,child});notice='Learning device disconnected.';refresh()}return}
    const setup=val('syncSetup'),parent=useLink?.kind==='parent'?useLink.code:val('syncParent'),child=useLink?.kind==='child'?useLink.code:val('syncChild-'+profile);
    if(name==='erase'&&!confirm('Permanently delete the online summaries and revoke all family codes? Local answers on each iPad are not deleted.'))return;
    busy=true;notice='Connecting…';refresh();
    try {
      if(name==='activate'){
        if(!validCode(setup,'A'))throw Error('Enter a valid one-time setup code.');
        const prev=settings.pending?.setup===setup?settings.pending:null;const p=prev?.parent||codeFor('P'),j=prev?.rayan||codeFor('J'),s=prev?.radin||codeFor('S');
        // Save staged codes first so an interrupted connection cannot lose activated credentials.
        const pending={setup, parent:p, rayan:j, radin:s};
        if(!save({...settings,pending}))throw Error('Could not store the private codes.');
        const ok=await rpc('academy_activate',{p_setup:setup,p_parent:p,p_junior:j,p_senior:s});
        if(ok!==true){const test=await rpc('academy_read',{p_token:p});if(!Array.isArray(test))throw Error('Setup code is invalid or already used.');}
        if(!save({...settings,pending:null,parent:p,generated:{rayan:j,radin:s}}))throw Error('Could not save the family link. Re-enter your setup code to recover.');revealed=true;await pull();notice='Family link ready. Copy your private codes to the correct devices.';
      } else if(name==='pairParent'){
        if(!validCode(parent,'P'))throw Error('Enter a valid parent code.');
        const result=await rpc('academy_read',{p_token:parent});
        if(!Array.isArray(result))throw Error('Parent code is invalid or revoked.');
        if(!save({...settings,parent,generated:useLink?.generated||(settings.parent===parent?settings.generated:null)}))throw Error('Could not save parent link.');
        rows=result;lastRead=now();readError='';refreshedFor=parent;pendingLink=null;revealed=Boolean(useLink?.generated);notice='Parent view connected.';
      } else if(name==='pairChild'){
        if(!validCode(child,kid.prefix))throw Error('Enter the pairing code for '+kid.name+'.');
        const result=await uploadSummary(profile,child,ensureDevice());
        if(!result.ok)throw Error('Pairing code is invalid or revoked.');
        if(!save({...settings,child:{...settings.child,[profile]:child},lastUpload:{...settings.lastUpload,[profile]:now()},partialReading:profile==='radin'?result.partial:settings.partialReading}))throw Error('Could not save the pairing.');
        pendingLink=null;delete uploadError[profile];notice=kid.name+' paired! '+result.total+' saved answers uploaded. '+(result.partial?'English answers remain on this device until the database allows English summaries.':'Future answers sync automatically.');if(settings.parent)await pull();
      } else if(name==='refresh')await pull();
      else if(name==='upload'){markDirty(profile);await flush();notice=uploadError[profile]||(!dirty.has(profile)?kid.name+': '+summary(profile,!(profile==='radin'&&settings.partialReading)).total+' saved answers uploaded.'+(profile==='radin'&&settings.partialReading?' English results remain local until the database update.':''):'Upload pending — keep this app open and connected.');if(settings.parent&&!dirty.has(profile))await pull();}
      else if(name==='erase'){
        if(!settings.parent)throw Error('Parent code required.');
        const ok=await rpc('academy_erase',{p_token:settings.parent});
        if(ok!==true)throw Error('Could not delete online summaries.');
        save({...initial,device:settings.device});rows=[];lastRead=null;readError='';refreshedFor=null;dirty.clear();revealed=false;qrKey=null;qrCache.clear();notice='Online summaries deleted and family codes revoked. Local history remains on each device.';
      }
    } catch(e){notice=e.message||'Unable to sync. Local history is safe.'}
    finally{busy=false;refresh()}
  }
  function init(options) {
    data=options.data;currentProfile=options.profile;refresh=options.refresh;refreshStatus=options.refreshStatus||refresh;onOpenPairing=options.openPairing||(()=>{});
    document.addEventListener('click', e=>{const b=e.target.closest?.('[data-sync]');if(!b)return;e.preventDefault();action(b.dataset.sync)});
    if(configured){
      addEventListener('hashchange',consumeLink);setTimeout(consumeLink,0);
      addEventListener('online',()=>{for(const k of Object.keys(settings.child))markDirty(k);if(options.parentVisible())autoPull()});
      addEventListener('focus',()=>{for(const k of Object.keys(settings.child))markDirty(k);if(options.parentVisible())autoPull()});
      setInterval(()=>{if(options.parentVisible())autoPull();if(dirty.size&&Date.now()-lastTry>12500)flush()},15000);
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){for(const k of Object.keys(settings.child))markDirty(k);if(options.parentVisible())autoPull()}else if(dirty.size)flush()});
      for(const k of Object.keys(settings.child))markDirty(k);
    }
  }
  return {init,panel,markDirty,remotePanel,deviceStatus,refreshParent:autoPull};
})();
