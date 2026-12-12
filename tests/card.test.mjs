import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
globalThis.HTMLElement=class {};
globalThis.customElements={get:()=>true};
const source=await readFile(new URL('../dist/darts-bracket-card.js',import.meta.url));
const {bracket,seeded,refreshDue,parseDraw}=await import('data:text/javascript;base64,'+source.toString('base64'));

test('winners flow through all eight sections and finals in draw order',()=>{
  const players=Array.from({length:128},(_,i)=>'Player '+(i+1));
  const rounds=[3,3,4,4,5,6,7].map((n,r)=>Array.from({length:64>>r},()=>[0,n]));
  rounds[0][0]=['W/O',null];
  const draw=bracket({players,rounds,updated:1});
  assert.equal(draw.rounds[1][0].pair[0],'Player 1');
  assert.deepEqual(draw.rounds[4][3].pair,['Player 112','Player 128']);
  assert.equal(draw.champion,'Player 128');
  rounds[6][0]=null;
  assert.equal(bracket({players,rounds,updated:1}).champion,undefined);
  rounds[0][1]=null;
  assert.throws(()=>bracket({players,rounds,updated:1}));
});

test('seed styling does not depend on winning',()=>{
  for(let n=1;n<=32;n++) assert.ok(seeded('Player ('+n+')'));
  for(const name of [undefined, 'Player', 'Player (Q)', 'Player (33)']) assert.ok(!seeded(name));
});

test('CET snapshots expire after the two scheduled writes',()=>{
  const ms=s=>Date.parse('2026-12-'+s+'+01:00');
  const afternoon=ms('12T18:30:00')/1000;
  assert.equal(refreshDue(afternoon,ms('13T01:30:59')),false);
  assert.equal(refreshDue(afternoon,ms('13T01:31:00')),true);
  const overnight=ms('13T01:30:02')/1000;
  assert.equal(refreshDue(overnight,ms('13T18:30:59')),false);
  assert.equal(refreshDue(overnight,ms('13T18:31:00')),true);
});

function article() {
  const lines=[];
  for(let section=0;section<=8;section++) {
    lines.push(section?'====Section '+section+'====':'===Finals===');
    for(let rd=1;rd<=(section?4:3);rd++){
      const n=(section?16:8)>>(rd-1);
      for(let pos=1;pos<=n;pos++){
        if(rd===1 && section){
          const id=(section-1)*16+pos;
          const seed=id%4===1?(id+3)/4:'Q';
          lines.push('| RD1-seed'+pos+' = '+seed,
            '| RD1-team'+pos+' = {{PDCFlag|Player '+id+'|avg=}}');
        }
        lines.push('| RD'+rd+'-score'+pos+' = '+(pos%2?[3,3,4,4,5,6,7][section?rd-1:rd+3]:0));
      }
    }
  }
  return lines.join('\n')+'\n';
}

test('complete article yields a seeded champion and preserves zero scores',()=>{
  const text=article();
  const data=parseDraw(text);
  assert.equal(data.players[127],'Player 128');
  assert.equal(bracket(data).champion,'Player 1 (1)');
  assert.deepEqual(data.rounds[0][0],[3,0]);
  assert.throws(()=>parseDraw(text.replace('Section 4','Missing')));
  assert.throws(()=>parseDraw(text.replace('seed1 = 1\n','seed1 = 2\n')));
  assert.throws(()=>parseDraw(text.replace('Player 1|','<b>Player 1</b>|')));
});

test('article variants, walkovers and unfinished matches',()=>{
  const raw=article().replace('PDCFlag|Player 1','PDCFlag|txt=Other|flag=ENG')
    .replace('RD1-score1 = 3','RD1-score1 = [[Walkover|w/o]]')
    .replace('RD3-score1 = 7','RD3-score1 = 2');
  const data=parseDraw(raw);
  assert.equal(data.players[0],'Other (1)');
  assert.deepEqual(data.rounds[0][0],['W/O',null]);
  assert.equal(bracket(data).champion,undefined);
});
