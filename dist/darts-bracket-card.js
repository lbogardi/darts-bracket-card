/*!
MIT License

Copyright (c) 2026 lbogardi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// World Darts Championship Bracket 0.2.0. No build step or external JS.
const endpoint = 'https://en.wikipedia.org/w/api.php?action=parse&page=2027_PDC_World_Darts_Championship&prop=wikitext&format=json&origin=*';
const snapshot = '/local/darts-2027.json';
let flight;

function player(raw) {
  const match=raw.match(/\{\{(?:#invoke:DartsRankings\|)?PDCFlag\s*\|([^}]+)/i);
  if (match) {
    const fields=match[1].split('|').map(x=>x.trim());
    raw=fields.find(x=>x.startsWith('txt='))?.slice(4) ?? fields[0];
  } else raw=raw.replace(/\{\{flagicon[^}]*}}/ig,'');
  const name=raw.replaceAll("''",'').trim().replace(/^\[\[|\]\]$/g,'').replace(/&apos;|&#39;/g,"'");
  if (!name || name.length>60 || /[{}<>|=\n]/.test(name)) throw Error('Unsupported player');
  return name;
}

// Extract only facts from the nine bracket templates. Never inject article HTML.
export function parseDraw(source, updated=Math.floor(Date.now()/1000)) {
  const players=[], seeds=new Set(), rounds=targets.map(()=>[]);
  for(let section=0;section<=8;section++) {
    const heading=section ? 'Section '+section : 'Finals';
    const start=new RegExp('^=+ *'+heading+' *=+ *$','im').exec(source);
    if(!start) throw Error('Missing draw section');
    const body=source.slice(start.index+start[0].length).split(/^={2,}/m,1)[0];
    const fields=new Map();
    for(const [,rd,kind,pos,text] of body.matchAll(/\|\s*RD(\d+)-(team|score|seed)(\d+)\s*=([^\n]*?)(?=\|\s*RD|\n|$)/ig))
      fields.set(rd+kind.toLowerCase()+Number(pos),text.trim().replace(/^'+|'+$/g,''));
    if(section) for(let i=1;i<=16;i++) {
      const seed=fields.get('1seed'+i);
      let label=player(fields.get('1team'+i));
      if(/^\d+$/.test(seed)) {
        if(+seed<1 || +seed>32) throw Error('Bad seed');
        seeds.add(+seed);
        label+=' ('+Number(seed)+')';
      }
      players.push(label);
    }
    for(let rd=1;rd<=(section?4:3);rd++) {
      const r=section?rd-1:rd+3;
      for(let i=1;i<((section?16:8)>>(rd-1));i+=2) {
        const pair=[i,i+1].map(n=>fields.get(rd+'score'+n));
        if(pair.includes(undefined)) throw Error('Missing score field');
        const walk=pair.map(x=>!/^(?:\{\{efn|<ref)/i.test(x) && /\b(walkover|w\/o)\b/i.test(x));
        let result=null;
        if(walk[0]!==walk[1]) result=walk.map(x=>x?'W/O':null);
        else if(pair.every(x=>/^\d+$/.test(x)) && Math.max(...pair)===targets[r] && Math.min(...pair)<targets[r])
          result=pair.map(Number);
        rounds[r].push(result);
      }
    }
  }
  if(seeds.size!==32 || players.filter(seeded).length!==32 || new Set(players.map(x=>x.replace(/ \(\d+\)$/,''))).size!==128)
    throw Error('Incomplete field');
  return {players, rounds, updated, fixtures:schedule(source,players)};
}

async function retrieve(local) {
  const response=await fetch(local?snapshot:endpoint,{
    credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',signal:AbortSignal.timeout(18000)
  });
  if(!response.ok) throw Error('Feed unavailable');
  const body=await response.json();
  return local?body:parseDraw(body.parse.wikitext['*']);
}

function requestDraw(local) {
  if(local) return retrieve(true);
  return flight ??= retrieve(false).finally(()=>{flight=undefined;});
}

const labels = ['Round 1','Round 2','Round 3','Round 4','Quarter-finals','Semi-finals','Final'];
const dates = ['11–19 Dec','20–23 Dec','27–29 Dec','29–30 Dec','1 Jan','2 Jan','3 Jan'];
const targets = [3,3,4,4,5,6,7];

export function bracket(data) {
  if (!Array.isArray(data.players) || !data.players.every(x=>typeof x==='string' && x.length>0 && x.length<=70) || data.players.length !== 128 || data.rounds.length !== 7 || !Number.isFinite(data.updated))
    throw Error('Invalid draw');
  let players = data.players;
  const rounds = data.rounds.map((scores, r) => {
    if (players.length !== scores.length * 2) throw Error('Invalid round');
    const matches = scores.map((score,i) => {
      const pair = players.slice(2*i, 2*i+2);
      if(score!==null && (!Array.isArray(score) || score.length!==2 ||
        (score.includes('W/O') ? !score.includes(null) : !score.every(x=>Number.isInteger(x) && x>=0 && x<=targets[r]) || score[0]===score[1])))
        throw Error('Invalid set score');
      const winner = score ? score.indexOf(score.includes('W/O') ? 'W/O' : targets[r]) : -1;
      if (score && (winner < 0 || !pair.every(Boolean))) throw Error('Invalid result');
      return {pair, score, winner};
    });
    players = matches.map(m => m.pair[m.winner]);
    return matches;
  });
  return {rounds, champion:players[0]};
}

export const matchDays = [
  ...[11,12,13,14,15,16,17,18,19,20,21,22,23,27,28,29,30].map(d=>'2026-12-'+d),
  '2027-01-01','2027-01-02','2027-01-03'
];

export function defaultDay(now=new Date()) {
  const local=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  return matchDays.find(day=>day>=local) ?? matchDays.at(-1);
}

export function dayLabel(day) {
  const weekday=new Date(day+'T12:00:00Z').getUTCDay();
  return day+' - '+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][weekday];
}

// Published opening draw, in bracket order. Also supports pre-schedule snapshots.
const openingDays=[
  11,12,11,12,13,13,16,13,12,12,12,11,19,12,14,19,
  16,17,18,17,16,15,17,17,15,15,13,14,18,16,19,16,
  13,18,15,17,19,15,13,14,14,16,12,13,17,13,17,16,
  17,15,16,18,15,18,19,19,18,18,18,19,12,11,15,19
];

function schedule(source, players) {
  const normal=s=>s.toLowerCase().normalize('NFKD').replaceAll('ł','l').replace(/[^a-z]/g,'');
  const names=players.map(normal);
  const fixtures={};
  let day;
  for(const line of source.split(/\r?\n/)){
    const header=line.match(/title\s*=\s*\w+,\s*(\d+) (December 2026|January 2027)/i);
    if(header) day=(header[2].toLowerCase().startsWith('dec')?'2026-12-':'2027-01-')+header[1].padStart(2,'0');
    if(!day) continue;
    const match=line.match(/^\|\s*'*(\d+)'*\s*\|\|/);
    if(!match) continue;
    const round=[64,96,112,120].findIndex(end=>Number(match[1])<=end);
    if(round<0) continue;
    // Session order differs from draw order. A named player identifies a
    // unique branch, even when the other participant is still undecided.
    const row=normal(line);
    const slots=new Set();
    names.forEach((name,i)=>{if(name && row.includes(name)) slots.add(i>>(round+1));});
    if(slots.size===1) fixtures[round+':'+[...slots][0]]=day;
  }
  return fixtures;
}

export function matchDay(fixtures,round,index) {
  if(round>=4) return matchDays[round+13];
  const day=fixtures?.[round+':'+index];
  if(matchDays.includes(day)) return day;
  return round===0 ? '2026-12-'+openingDays[index] : null;
}

function pagesFor(fixtures,day) {
  const pages=new Set();
  for(let r=0;r<7;r++) for(let i=0;i<(64>>r);i++)
    if(matchDay(fixtures,r,i)===day) pages.add(r>=4?finals:i>>(4-r));
  return pages;
}

const cacheKey = 'darts-bracket-card-2027-v2-';
const finals = 4;
const minute = 60000;

// The entire championship uses CET. Let the server finish its scheduled write first.
export function refreshDue(updated, now) {
  const day = 1440 * minute;
  const midnight = Math.floor(now/day)*day;
  const afternoon = midnight + (17*60+31)*minute;
  const evening = midnight + 31*minute;
  const latest = now >= afternoon ? afternoon : now >= evening ? evening : afternoon-day;
  return updated*1000 < latest-minute;
}

export function seeded(name) {
  return / \(([1-9]|[12]\d|3[0-2])\)$/.test(name);
}

const styles = `
:host{display:block;color:#ecf5ff;font-family:var(--primary-font-family,system-ui);--accent:#59e4bd;--line:#476581}
*{box-sizing:border-box}
main{background:radial-gradient(ellipse at 87% 2%,#113653,transparent 58%),#081524;display:flex;flex-direction:column;
 height:var(--available,calc(100dvh - 60px));min-height:410px;padding:4px clamp(6px,1vw,16px);gap:3px;container-type:inline-size}
header,nav,footer,.row{display:flex;align-items:center}
header,footer{justify-content:space-between;gap:6px}
h1{font-size:clamp(15px,1.75cqw,22px);margin:0;letter-spacing:-.4px;line-height:1.1}
h1 span,.won{color:var(--accent)}
.small,footer,small{font-size:11px;color:#acc3d8;line-height:1.2}
.small{font-variant-numeric:tabular-nums}
nav{display:flex;gap:4px;flex:1;max-width:620px}
button{color:#c9dcf1;flex:1;background:#172b42;border:1px solid #304a63;border-radius:7px;padding:0 2px;height:34px;font-family:inherit;font-weight:600;font-size:13px;cursor:pointer}
button[aria-pressed=true]{background:var(--accent);border-color:transparent;color:#042322;font-weight:bold}
select,.spoiler{flex:none;color:#edf6ff;background:#172b42;height:34px;border:1px solid #476581;border-radius:7px;padding:0 6px;font:600 12px system-ui;cursor:pointer}
.spoiler[aria-pressed=true]{background:#263950;color:#ffda80;border-color:#967c47}
.match.scheduled{outline:1px solid #ff545f;outline-offset:-1px}
.day-tab{box-shadow:inset 0 -3px #ff545f}
.day-key{color:#ff858c}
button:focus-visible,select:focus-visible{outline:2px solid white}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2.4cqw;flex:1;min-height:0}
.col{min-height:0;display:flex;flex-direction:column;min-width:0}
h2{display:flex;align-items:baseline;justify-content:space-between;margin:0;height:19px;line-height:1.2;font-size:clamp(12px,1.25cqw,15px);color:#e6f4ff}
small{font-weight:400}
.slot{flex:1;position:relative;display:flex;align-items:center;min-height:0}
.match{width:100%;height:var(--match);border-radius:4px;background:#172c44;overflow:hidden;font-variant-numeric:tabular-nums}
.row{height:50%;font-size:var(--font);gap:3px;padding-left:6px;line-height:1}
.row+.row{box-shadow:inset 0 1px #ffffff12}
.row b{margin-left:auto;text-align:center;background:#243f59;min-width:1.8em;height:100%;display:grid;place-items:center}
.row span{white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}
.seeded span,.gold{color:#ffda80;font-weight:650}
.won{font-weight:650;background:#133e44}
.won b{background:#166250;color:#c1ffea}
.empty{color:#829bb2}
.col:not(:last-child) .slot:after,.col:not(:first-child) .slot:before{content:'';position:absolute;border:0 solid var(--line);width:1.2cqw;pointer-events:none}
.col:not(:last-child) .slot:after{left:100%;height:50%;border-right-width:2px}
.col:not(:last-child) .slot:nth-of-type(odd):after{top:50%;border-top-width:2px}
.col:not(:last-child) .slot:nth-of-type(even):after{bottom:50%;border-bottom-width:2px}
.col:not(:first-child) .slot:before{right:100%;border-top-width:2px}
.grid .col.final-match .slot:after{display:none}
.grid .col.final-match + .col .slot:before{width:2.4cqw}
.champ{width:100%;text-align:center;border:1px solid #d5af5d;border-radius:10px;padding:14px 4px;color:#ffe4a0;font-size:clamp(14px,1.6cqw,20px)}
.champ div{font-size:11px;letter-spacing:1px;margin-bottom:6px}
a{color:#aacee8}
.warn{color:#ffcb77}
@container(max-width:1100px){h1{max-width:180px}button{font-size:12px}}
@container(max-width:790px){h1{font-size:13px;max-width:134px}header{gap:4px}nav{gap:2px}.spoiler,select{font-size:11px;padding:0 3px}}
@container(max-width:640px){.grid{column-gap:5cqw;overflow-x:auto;scroll-snap-type:x mandatory;display:flex}
.grid .col.final-match + .col .slot:before{width:5cqw}
.col{flex:0 0 47.5%;scroll-snap-align:start}.col:not(:last-child) .slot:after,.col:not(:first-child) .slot:before{width:2.5cqw}
header{flex-wrap:wrap}nav{order:4;flex-basis:100%}footer{font-size:10px}h1{font-size:14px;max-width:none;flex-basis:100%}select{flex:1}h2 small,.legend{display:none}}
`;
function add(parent,tag,cls='',text='') {
  const node=document.createElement(tag);
  node.className=cls; node.textContent=text; parent.append(node); return node;
}
class DartsDraw extends HTMLElement {
  hideResults=true;
  day=defaultDay();
  followToday=true;
  static getStubConfig() { return {source:'wikipedia'}; }
  getCardSize() { return 10; }
  getGridOptions() { return {columns:'full',rows:'auto'}; }
  setConfig(config) {
    const source=config.source ?? 'wikipedia';
    if (!['wikipedia','snapshot'].includes(source)) throw Error('Choose wikipedia or snapshot');
    if (source===this.source) return;
    this.source=source;
    this.data=this.tree=this.page=this.checked=this.retryAt=undefined;
    this.failed=false;
    if(this.isConnected) this.start();
  }
  start() {
    this.restore();
    this.render();
    this.load();
  }
  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({mode:'open'});
    if(this.source) this.restore();
    this.render();
    this.observer=new ResizeObserver(()=>this.fit());
    this.observer.observe(this);
    window.addEventListener('resize',this.fit);
    document.addEventListener('visibilitychange',this.load);
    this.timer=setInterval(this.load,60000);
    this.load();
  }
  restore() {
    try {
      const cached=JSON.parse(localStorage.getItem(cacheKey+this.source));
      if (cached?.data.updated >= (this.data?.updated ?? 0)) {
        this.accept(cached.data);
        this.checked=cached.checked;
      }
    } catch { /* Storage can be disabled or corrupt. Fetch normally. */ }
  }
  disconnectedCallback() {
    clearInterval(this.timer); this.observer?.disconnect();
    window.removeEventListener('resize',this.fit);
    document.removeEventListener('visibilitychange',this.load);
  }
  accept(data) {
    this.tree=bracket(data);
    this.data=data;
    this.page ??= pagesFor(data.fixtures,this.day).values().next().value ?? 0;
  }
  load=async()=>{
    if (!this.source || document.hidden || this.pending===this.source || Date.now()<this.retryAt) return;
    if(this.followToday && this.day!==defaultDay()){
      this.day=defaultDay();
      this.page=pagesFor(this.data?.fixtures,this.day).values().next().value ?? 0;
      this.render();
    }
    const now=Date.now();
    this.stamp();
    if (this.data && !this.failed && this.checked <= now) {
      // Retry an overdue snapshot periodically, even if a scheduled run was late.
      if (this.tree.champion || !refreshDue(this.data.updated,now) || now-this.checked < 5*minute) return;
    }
    const source=this.source;
    this.pending=source;
    try {
      const data=await requestDraw(source==='snapshot');
      if(source!==this.source) return;
      if(this.data && this.data.rounds.some((r,i)=>r.some((m,k)=>m && !data.rounds[i][k])))
        throw Error('Incomplete results');
      if (this.data && data.updated<this.data.updated) throw Error('Older snapshot');
      const changed=data.updated !== this.data?.updated;
      this.accept(data);
      this.failed=false;
      this.checked=now;
      try { localStorage.setItem(cacheKey+source,JSON.stringify({data,checked:now})); } catch {}
      if (changed) this.render();
      else this.stamp();
    } catch {
      if(source!==this.source) return;
      this.retryAt=Date.now()+15*minute;
      this.failed=true; this.stamp();
    } finally { if(this.pending===source) this.pending=undefined; }
  };
  stamp() {
    const node=this.shadowRoot.querySelector('footer span');
    if (!this.data) { node.textContent=this.failed?(this.source==='snapshot'?'Missing /local/darts-2027.json':'Draw unavailable. Retrying in 15 minutes.'):'Loading draw…';return; }
    const age=Date.now()-this.data.updated*1000;
    const stale=this.failed || (!this.tree.champion && age>18*3600000);
    node.className=stale?'warn':'';
    const date=new Date(this.data.updated*1000).toLocaleString('en-GB',{timeZone:'Europe/Amsterdam',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    node.textContent=(stale?'Last saved · ':'Checked · ')+date+' CET';
  }
  fit=()=>{
    const root=this.shadowRoot, main=root.querySelector('main');
    const available=Math.floor(innerHeight-Math.max(0,this.getBoundingClientRect().top)-2);
    main.style.setProperty('--available',available+'px');
    const slot=root.querySelector('.slot');
    if (!slot) return;
    const h=Math.min(this.page===finals?58:46,slot.getBoundingClientRect().height-2);
    main.style.setProperty('--match',h+'px');
    const size=Math.max(10,Math.min(16,h*.45,slot.clientWidth*.085));
    main.style.setProperty('--font',size+'px');
    const names=[...root.querySelectorAll('.row span')];
    for (const n of names) { n.style.fontSize=''; n.style.transform=''; }
    const widths=names.map(n=>[n.scrollWidth,n.clientWidth]);
    names.forEach((n,i)=>{
      const [full,space]=widths[i];
      if (space && full>space) n.style.fontSize=Math.max(10,Math.floor(size*space/full))+'px';
    });
  };
  render() {
    const root=this.shadowRoot;
    root.replaceChildren();
    add(root,'style','',styles);
    const main=add(root,'main'), header=add(main,'header');
    const title=add(header,'h1','','PDC World Darts Championship ');
    add(title,'span','','2027');
    if (this.data) {
      const pages=pagesFor(this.data.fixtures,this.day);
      const picker=add(header,'select');
      picker.setAttribute('aria-label','Match day');
      for(const day of matchDays) add(picker,'option','',dayLabel(day)).value=day;
      picker.value=this.day;
      picker.onchange=()=>{
        this.day=picker.value;
        this.followToday=this.day===defaultDay();
        const choices=pagesFor(this.data.fixtures,this.day);
        if(!choices.has(this.page)) this.page=choices.values().next().value ?? 0;
        this.render();
        root.querySelector('select').focus({preventScroll:true});
      };

      const nav=add(header,'nav');nav.setAttribute('aria-label','Draw sections');
      for (let i=0;i<=finals;i++) {
        const b=add(nav,'button');
        b.setAttribute('aria-pressed',String(i===this.page));
        if(pages.has(i)) b.classList.add('day-tab');
        b.textContent=i===finals?'Finals':'Draw '+(i+1);
        b.onclick=()=>{this.page=i;this.render();root.querySelector('nav [aria-pressed=true]').focus({preventScroll:true});};
      }
      const shield=add(header,'button','spoiler',this.hideResults?'Spoiler mode: on':'Spoiler mode: off');
      shield.setAttribute('aria-pressed',String(this.hideResults));
      shield.onclick=()=>{
        this.hideResults=!this.hideResults;
        this.render();
        root.querySelector('.spoiler').focus({preventScroll:true});
      };
      const grid=add(main,'div','grid');
      const final=this.page===finals;
      for(let j=0;j<(final?3:4);j++){
        const r=final?j+4:j, col=add(grid,'div',r===6?'col final-match':'col');
        const head=add(col,'h2','',labels[r]);
        add(head,'small','',dates[r]);
        const n=16>>j;
        const matches=final?this.tree.rounds[r]:this.tree.rounds[r].slice(n*this.page,n*(this.page+1));
        for(const [offset,m] of matches.entries()){
          const index=final?offset:n*this.page+offset;
          const slot=add(col,'div','slot'), box=add(slot,'div','match');
          if(matchDay(this.data.fixtures,r,index)===this.day) box.classList.add('scheduled');
          m.pair.forEach((player,k)=>{
            // Suppress advancement in the DOM, including tooltips and accessible text.
            const name=this.hideResults && r>0 ? null : player;
            const row=add(box,'div','row'+(!name?' empty':!this.hideResults && k===m.winner?' won':''));
            if (seeded(name)) row.classList.add('seeded');
            const hidden=this.hideResults && r>0;
            const label=name || (hidden?'Winner of '+labels[r-1]+' #'+(2*index+k+1):'TBD');
            add(row,'span','',label).title=label;
            add(row,'b','',this.hideResults?'–':String(m.score?.[k]??'–'));
          });
        }
      }
      if(final){
        const col=add(grid,'div','col');add(col,'h2','','Champion');
        const champ=add(add(col,'div','slot'),'div','champ');
        add(champ,'div','','WORLD CHAMPION');
        champ.append(this.hideResults?'Hidden':this.tree.champion||'To be decided');
      }
    }
    const foot=add(main,'footer');add(foot,'span');
    const legend=add(foot,'div','legend');
    add(legend,'span','gold','Seeded');
    legend.append('  ·  ');
    if(!this.hideResults){
      add(legend,'span','won','Winner');
      legend.append('  ·  ');
    }
    add(legend,'span','day-key',pagesFor(this.data?.fixtures,this.day).size?'Selected day':'Pairings not announced');
    const link=add(foot,'a','','Wikipedia · draw & results');
    link.href='https://en.wikipedia.org/wiki/2027_PDC_World_Darts_Championship#Draw';
    link.target='_blank';link.rel='noopener noreferrer';
    this.stamp();this.fit();
  }
}
if(!customElements.get('darts-bracket-card')) {
  customElements.define('darts-bracket-card',DartsDraw);
  window.customCards ??= [];
  window.customCards.push({type:'darts-bracket-card',name:'World Darts Championship Bracket',
    description:'2027 draw, seeded players and set scores. Uses Wikipedia by default.',preview:true});
}
