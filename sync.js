/* Shiji: opt-in, live, encrypted exchange. No broker connection until start().
 * Requires vendor/mqtt.min.js (MQTT.js, MIT) and a secure Web Crypto context.
 * Relays see IP, opaque topic, timing and lengths. They are not a backup.
 */
(() => {
  'use strict';
  const URLS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const BYTES = 12288, MAX_PARTS = 640, BINS = 64, ALIVE = 48000;
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8', {fatal:true});
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  const hex = arr => Array.from(arr, b => b.toString(16).padStart(2,'0')).join('');
  const digest = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
  const asKey = raw => raw.match(/.{4}/g).join('-');
  const idOK = x => typeof x === 'string' && /^[0-9a-f]{32}$/.test(x);
  const rootOK = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
  const pause = ms => new Promise(resolve => setTimeout(resolve,ms));

  async function keys(secret) {
    // Key and topic are independent, purpose-separated outputs. Secret is random,
    // not a user password. Do not use a shared short PIN as the pairing secret.
    const src = await crypto.subtle.importKey('raw',enc.encode(secret),'HKDF',false,['deriveKey','deriveBits']);
    const purpose = info => ({name:'HKDF',hash:'SHA-256',salt:enc.encode('study-atlas/timebook/v1'),info:enc.encode(info)});
    const room = hex(new Uint8Array(await crypto.subtle.deriveBits(purpose('room'),src,256)));
    const key = await crypto.subtle.deriveKey(purpose('messages'),src,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    return {key, topic:'shiji/1/'+room};
  }
  function stable(_,v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    return Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]]));
  }
  async function snapshot(rows) {
    if (!Array.isArray(rows)) throw Error('无效的本地记录');
    // A simple bin selector, NOT used as an integrity or security check.
    const bins = Array.from({length:BINS},()=>[]);
    for (const row of rows) {
      const str = JSON.stringify(row,stable);
      let idx = 0;
      for (const c of String(row.id || str)) idx = (idx*31+c.charCodeAt(0)) & (BINS-1);
      bins[idx].push(str);
    }
    const sums = await Promise.all(bins.map(b=>b.length?digest(b.sort().join('\n')):''));
    return {bins,sums,root:await digest(sums.join(':'))};
  }
  class SyncLink {
    static key() {
      return asKey(Array.from(random(32),n=>alphabet[n&31]).join(''));
    }
    static normalize(input) {
      const raw = String(input||'').toUpperCase().replace(/[\s-]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
      return raw.length===32 && Array.from(raw).every(c=>alphabet.includes(c)) ? asKey(raw) : '';
    }
    constructor({key,read,merge,state}) {
      this.secret = SyncLink.normalize(key);
      this.read = read; this.merge = merge; this.state = state || (()=>{});
      this.code = ''; this.session = ''; this.running = false;
      this.onWake = () => {
        if (!this.running || document.hidden) return;
        for (const p of this.routes) {
          if (!p.ready && !p.client?.connected && !p.client?.reconnecting) p.client?.reconnect();
        }
        this.changed();
      };
      this.onOffline = () => this._state('error');
    }
    _state(code) {
      if (this.running && code!==this.code) {
        this.code = code;
        try { this.state(code); } catch (_) {}
      }
    }
    async start() {
      if (this.running) return;
      this.running=true;
      this.code='';
      this._state('connecting');
      if (!this.secret || !window.mqtt || !globalThis.crypto?.subtle) {this._state('error');return;}
      const session = this.session = hex(random(16));
      this.peers=new Map();
      this.sent=new Map();
      this.parts=new Map();
      this.seen=new Set();
      this.routes=[];
      this.serial=Promise.resolve();
      this.seq=0;
      this.cache=null;
      this.sendPending=0;
      this.since=Date.now();
      try {
        const {key,topic}=await keys(this.secret);
        if (!this.running || session!==this.session) return;
        this.key=key;this.topic=topic;
        this._route(URLS[0]);
        // Try another network path if the first one has no confirmed peer.
        this.ticker=setInterval(()=>this._tick(),14000);
        window.addEventListener('online',this.onWake);
        window.addEventListener('offline',this.onOffline);
        document.addEventListener('visibilitychange',this.onWake);
      } catch (_) { this._state('error'); }
    }
    _route(url) {
      const r={ready:false,failed:false,lastHello:0};
      this.routes.push(r);
      const s=this.session;
      const live=()=>this.running && this.session===s;
      const down=()=>{
        if (!live()) return;
        r.ready=false;r.failed=true;
        for (const p of this.peers.values()) p.delete(r);
        if (this.routes.length===1 && navigator.onLine!==false) this._route(URLS[1]);
        this._update();
      };
      try {
        const client=r.client=mqtt.connect(url,{
          clientId:'sj'+hex(random(10)), protocolVersion:4, clean:true,
          reconnectPeriod:8500, connectTimeout:24000, keepalive:35,
          queueQoSZero:false, timerVariant:'native', resubscribe:false
        });
        client.on('error',down);
        client.on('close',down);
        client.on('offline',down);
        client.on('connect',()=>{
          if (!live()) return;
          client.subscribe(this.topic,{qos:0},(err,granted)=>{
            if (!live()) return;
            if (err || !granted?.length || granted[0].qos>2) {down();return;}
            r.ready=true;r.failed=false;
            this._update();
            this._hello(r);
          });
        });
        client.on('message',(topic,bytes,packet)=>{
          if (!live() || !r.ready || topic!==this.topic || packet.retain || bytes.length<28 || bytes.length>24576) return;
          this.serial=this.serial.then(()=>live()?this._receive(r,bytes,s):null)
            .catch(()=>{if(live())this._state('error')});
        });
      } catch (_) { down(); }
    }
    _update() {
      const now=Date.now();
      for (const [id,list] of this.peers) {
        for (const [r,t] of list) if (!r.ready || now-t>ALIVE) list.delete(r);
        if (!list.size) this.peers.delete(id);
      }
      for (const [k,t] of this.sent) if(now-t>22000)this.sent.delete(k);
      for (const [k,v] of this.parts) if(now-v.at>60000)this.parts.delete(k);
      const available=this.routes.some(p=>p.ready);
      this._state(navigator.onLine===false?'error':this.peers.size?'connected':
        available?'waiting':now-this.since>34000 || this.routes.every(p=>p.failed)?'error':'connecting');
    }
    _tick() {
      if(!this.running)return;
      this._update();
      if(!this.peers.size && this.routes.length===1)this._route(URLS[1]);
      for (const r of this.routes) if(r.ready)this._hello(r);
    }
    _snapshot(full=true) {
      // Negotiate point events only with peers that can read them. 1.0
      // receives an unchanged duration-only digest and payload.
      if(!this.cache)this.cache={};
      const key=full?'all':'time';
      if(!this.cache[key]){
        const rows=this.read();
        this.cache[key]=snapshot(full?rows:rows.filter(o=>o.kind!=='yawn'))
      }
      return this.cache[key];
    }
    async _hello(r) {
      const s=this.session;
      try {
        const snap=await this._snapshot();
        if(!this.running || s!==this.session)return;
        r.lastHello=Date.now();
        await this._send(r,{k:'h',d:snap.root,points:1});
      } catch (_) { if(this.running && s===this.session)this._state('error'); }
    }
    async _send(r,msg) {
      if(!this.running || !r.ready || !r.client?.connected)return false;
      const from=this.session, iv=random(12);
      const plain=enc.encode(JSON.stringify({...msg,from,n:++this.seq,at:Date.now()}));
      const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(this.topic)},this.key,plain);
      if(!this.running || from!==this.session || !r.ready || !r.client.connected)return false;
      const packet=new Uint8Array(iv.length+cipher.byteLength);
      packet.set(iv);packet.set(new Uint8Array(cipher),iv.length);
      r.client.publish(this.topic,packet,{qos:0,retain:false});
      return true;
    }
    async _receive(r,bytes,s) {
      let m;
      try {
        const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12),additionalData:enc.encode(this.topic)},this.key,bytes.subarray(12));
        m=JSON.parse(dec.decode(plain));
      } catch (_) {return;}
      if(!this.running || s!==this.session || !r.ready || !m || m.from===s || !idOK(m.from) ||
         !Number.isSafeInteger(m.n) || !Number.isSafeInteger(m.at) || Math.abs(Date.now()-m.at)>300000 ||
         (m.k!=='h' && m.to!==s))return;
      const marker=m.from+':'+m.n;
      if(this.seen.has(marker))return;
      this.seen.add(marker);
      if(this.seen.size>4096)this.seen.delete(this.seen.values().next().value);
      if(m.k==='h' && rootOK(m.d)) {
        const snap=await this._snapshot(m.points===1);
        if(!this.running || s!==this.session)return;
        await this._send(r,{k:'a',to:m.from,d:snap.root,b:snap.root===m.d?null:snap.sums,points:1});
        if(!this.peers.get(m.from)?.has(r) && Date.now()-r.lastHello>800)this._hello(r);
        return;
      }
      if(m.k==='a' && rootOK(m.d)) {
        if(!this.peers.has(m.from))this.peers.set(m.from,new Map());
        this.peers.get(m.from).set(r,Date.now());
        this._update();
        const own=await this._snapshot(m.points===1);
        if(!this.running || this.session!==s || own.root===m.d || !Array.isArray(m.b) ||
           m.b.length!==BINS || !m.b.every(v=>v===''||rootOK(v)))return;
        const pair=m.from+':'+own.root+':'+m.d;
        if(this.sent.has(pair))return;
        this.sent.set(pair,Date.now());
        const data=own.bins.flatMap((b,i)=>m.b[i]===own.sums[i]?[]:b);
        if(data.length)await this._transfer(r,m.from,s,data);
        return;
      }
      if(m.k==='b' && idOK(m.x) && Number.isInteger(m.i) && Number.isInteger(m.len) &&
         m.i>=0 && m.i<m.len && m.len<=MAX_PARTS && typeof m.data==='string' &&
         m.data.length<=BYTES*4/3 && /^[A-Za-z0-9+/]*={0,2}$/.test(m.data)) {
        // Only a paired peer could authenticate a frame for this random session.
        const transfer=m.from+':'+m.x;
        if(!this.parts.has(transfer)){
          if(this.parts.size>=4)this.parts.delete(this.parts.keys().next().value);
          this.parts.set(transfer,{len:m.len,chunks:new Map(),at:Date.now()});
        }
        const batch=this.parts.get(transfer);
        if(batch.len!==m.len || batch.chunks.has(m.i))return;
        batch.chunks.set(m.i,Uint8Array.from(atob(m.data),c=>c.charCodeAt(0)));
        batch.at=Date.now();
        if(batch.chunks.size!==m.len)return;
        this.parts.delete(transfer);
        const joined=new Uint8Array([...batch.chunks.values()].reduce((a,b)=>a+b.length,0));
        let pos=0;
        for(let i=0;i<m.len;i++){const part=batch.chunks.get(i);joined.set(part,pos);pos+=part.length;}
        const rows=JSON.parse(dec.decode(joined));
        if(!Array.isArray(rows) || !rows.every(v=>v&&typeof v==='object'&&!Array.isArray(v)))return;
        const changed=await this.merge(rows);
        if(this.running && this.session===s && changed)this.changed();
      }
    }
    async _transfer(r,to,s,data) {
      const buf=enc.encode('['+data.join(',')+']'), x=hex(random(16)), len=Math.ceil(buf.length/BYTES);
      if(len>MAX_PARTS)throw Error('同步包过大，请用备份转移');
      for(let i=0;i<len;i++) {
        if(!this.running || s!==this.session || !r.ready)return;
        const part=buf.subarray(i*BYTES,(i+1)*BYTES);
        if(!await this._send(r,{k:'b',to,x,i,len,data:btoa(String.fromCharCode(...part))}))return;
        if (i+1<len) await pause(215);
      }
    }
    changed() {
      if(!this.running)return;
      this.cache=null;
      clearTimeout(this.sendPending);
      this.sendPending=setTimeout(()=>{
        if(!this.running)return;
        for(const r of this.routes)if(r.ready)this._hello(r);
      },220);
    }
    close() {
      this.running=false;this.session='';
      clearInterval(this.ticker);clearTimeout(this.sendPending);
      window.removeEventListener('online',this.onWake);
      window.removeEventListener('offline',this.onOffline);
      document.removeEventListener('visibilitychange',this.onWake);
      for(const r of this.routes||[]){r.ready=false;r.client?.end(true);}
      this.routes=[];
      this.cache=null;this.key=null;this.topic='';
      this.peers?.clear();this.parts?.clear();this.sent?.clear();this.seen?.clear();
    }
  }
  window.SyncLink=SyncLink;
})();
