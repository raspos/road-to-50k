import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
function section(from,to) {
  const a = html.indexOf(from);
  const b = html.indexOf(to,a+1);
  assert.ok(a>=0 && b>a, from);
  return html.slice(a,b);
}
test('the newspaper landing host uses the matching CloudFront renditions and offline playback stays local',()=>{
  const source=section('function mediaSource(node)', 'function visible(el,v)');
  for(const hostname of ['50k.databrew.co.kr','d1d507vi0zco0x.cloudfront.net','localhost','']){
    for(const compactMedia of [true,false]){
      const scope={location:{hostname},compactMedia};
      runInNewContext(source,scope);
      for(const file of ['road-intro-0438.mp4','score-0438.m4a','dawn.mp4','alley7.mp4']){
        const base='';
        assert.equal(scope.mediaSource({dataset:{src:'media/'+file}}),base+(compactMedia?'media/mobile/':'media/')+file);
      }
    }
  }
});
function player(outcome='pending') {
  const calls=[], timers=new Map(), intervals=new Map(), listeners={};
  const state={ready:true,t:0,play:false,muted:false};
  const intro={
    paused:true,currentTime:0,readyState:0,muted:true,
    play(){
      calls.push('video');
      if(outcome==='blocked')return Promise.reject(Error('Playback denied'));
      this.paused=false;
      return outcome==='pending'?new Promise(()=>{}):Promise.resolve();
    }
  };
  const status={textContent:''}, direct={hidden:true};
  const controls={state,intro,compactMedia:true,dcExport:false,extraScene:'',frameFallback:0,lastDraw:0,
    window:{addEventListener:(k,fn)=>{listeners[k]=fn}},
    setInterval(fn,ms){intervals.set(ms,fn);return ms},clearInterval(key){intervals.delete(key)},
    id:k=>k==='intro'?intro:k==='state'?status:k==='direct'?direct:null,
    document:{hidden:false},drawer:{open:false},stage:{classList:{add(){}}},
    now:()=>0,performance:{now:()=>1},expectedY:0,extent:40000,scrollY:0,
    requestAnimationFrame(){},cancelAnimationFrame(){},raf:0,lastPointer:0,autoEpoch:0,
    musicStart(){calls.push('audio');controls.music.paused=false},musicStop(){calls.push('stop');controls.music.paused=true},
    syncButtons(){},render(){},tick(){},music:{paused:true,readyState:0,currentTime:0},
    setTimeout(fn,ms){timers.set(ms,fn);return ms},clearTimeout(key){timers.delete(key)},
    move(){state.play=false},pause(){state.play=false;controls.clearWaiting()}
  };
  runInNewContext([
    section('const introSec=','const dcExport='),
    section("const intro=id('intro')",'function renderIntro()'),
    section('function syncIfLate(){','function tick(){'),
    section('function play(){','function move(t,'),
    section('function intervene(){',"window.addEventListener('resize'"),
    section('function beginFilm(event){',"startButton.addEventListener('click'")
  ].join('\n'),controls);
  controls.beginFilm({});
  return {controls,state, calls, timers,intervals, status,direct,intro,listeners};
}

test('one activation starts both media immediately and a decoded frame clears the timeout',()=>{
  const p=player('ok');
  p.controls.beginFilm({});
  assert.deepEqual(p.calls,['audio','video']);
  assert.equal(p.intervals.size,1);
  assert.equal(p.intervals.get(55),p.controls.syncIfLate);
  assert.ok(p.status.textContent);
  p.intro.readyState=3;p.intro.currentTime=.033;
  assert.equal(p.controls.introTime(),.033);
  assert.equal(p.timers.size,0);assert.equal(p.status.textContent,'');
});
test('native MP4 is offered without relying on animation frames or a settled play promise',()=>{
  const p=player();
  p.timers.get(2000)();assert.equal(p.direct.hidden,false);
  p.timers.get(10000)();assert.equal(p.state.ready,true);
  assert.equal(p.direct.hidden,false);
});
const creditAt=runInNewContext([
  section('const clamp=','const clock='),section('function mapShot(', 'const gridCue='),
  section('function extendedCredit(t){','const fRows='),
  section('function sixCredit(t){','function resetSix(){'),
  section('const dcPhoto=[','];')+'];',
  section('const introSec=','const dcExport='),
  'state=>{const t=state.t,shot=storyTime(t);',
  section('const label=state.ready||t<10?', 'once(credit,'),
  'return label}'
].join('\n'));
test('the first 30 and next 14 frames carry their own photo credits at 30 fps',()=>{
  assert.equal(creditAt({ready:true,t:0}),'사진 서울시');
  for(let frame=0;frame<300;frame++){
    const expected=frame<30?'사진 서울시':frame<44?'사진 국가기록원·서울기록원':'영상 정인혜·권다빈';
    assert.equal(creditAt({ready:false,t:frame/30}),expected,'frame '+frame);
  }
  assert.equal(creditAt({ready:false,t:10}),'한강 · 85 Trol / Pexels');
});
test('every visible shot keeps the active picture or chart source through both fades',()=>{
  const state={ready:false,play:true,t:10};
  const {films,paintFilm,storyTime}=runInNewContext([
    section('const clamp=','const clock='),
    section('function storyTime(t)', 'const dcExport='),section('function mapShot(', 'const gridCue='),
    section('function visible(el,v){','const show='),
    section('const films=','].map(([key,a,b],index)=>{')+'].map(([key,a,b])=>({key,a,b}));',
    section('function paintFilm(f,t){','function syncButtons()'),
    '({films,paintFilm,storyTime})'
  ].join('\n'),{state,masterWaiting:false,dcExport:false,mediaSource:()=>''});
  const labels={
    dawn:'한강 · 85 Trol / Pexels',wafer:'웨이퍼 · AI 재현 / databrew',
    ship:'항만 · Glenn Langhorst / Pexels',street:'한국은행 국민계정　|　서울 · ONE LEE / Pexels',
    train:'도쿄 · Edgar C / Pexels',people:'시부야 · Sheraz Khan / Pexels',
    dublin:'더블린 리피강 · Luciann Photography / Pexels',swiss:'취리히 트램 · Amer Mansour / Pexels',
    us:'뉴욕증권거래소 · CityXcape / Pexels',singapore:'싱가포르 마리나베이 · Thet Tun Aung / Pexels',
    han:'한강 · 85 Trol / Pexels',freight:'세계은행 WDI　|　항만 · Glenn Langhorst / Pexels',
    flow:t=>t<193.5?'사무실 · Adrian Frentescu / Pexels':'서울 도로 · Alexander Lutkov / Pexels',
    people7:'한국은행 국민계정　|　서울 상점가 · 거열 박 / Pexels',
    morning:t=>t<249.1?'한국은행 ECOS　|　한강 · 85 Trol / Pexels':'한강 · 85 Trol / Pexels',
    alley7:'홍대 골목 · 거열 박 / Pexels'
  };
  const shots=films.map(({key,a,b})=>({
    key,a,b,last:-1,el:{style:{}},still:{hasAttribute:()=>true},
    video:{paused:false,readyState:4,currentTime:0,hasAttribute:()=>false,pause(){}}
  }));
  assert.deepEqual(Array.from(shots,s=>s.key).sort(),Object.keys(labels).sort());
  // At a chart cut the chart takes over the credit while the outgoing plate fades.
  const charts=[
    [21,27,'산업통상부 · 기간별 누계'],[29.65,48,'databrew 조건부 추산 · 정부 공식 전망 아님'],
    [48,54.5,'세계은행 WDI · 1970~2025년'],[59,66.5,'세계은행 WDI'],[71,85,'세계은행 WDI'],
    [90,99,'세계은행 WDI · 아일랜드 통계청'],[104,136.38,'세계은행 WDI · databrew 분석'],
    [147.33,166.22,'한국은행 ECOS · 1인당 명목 국민총소득'],
    [166.22,173,'국회예산정책처 · 2020년 불변 구매력평가 기준'],[173,183.5,'세계은행 WDI · 경제활동인구조사'],
    [215,224,'databrew 조건부 추산 · 정부 공식 전망 아님'],[224,245,'databrew 가정 실험 · 예측 아님']
  ];
  for(let frame=300;frame<278*30;frame++){
    state.t=frame/30;
    const t=storyTime(state.t);
    for(const shot of shots)paintFilm(shot,t);
    const visible=shots.filter(({el})=>el.style.visibility==='visible');
    const source=creditAt(state),chart=charts.find(([a,b])=>a<=t&&t<b);
    if(chart)assert.equal(source,chart[2],'chart at '+state.t+'s');
    else{
      const active=visible.find(({a,b})=>a<=t&&t<b);
      assert.ok(active,'visible film at '+state.t+'s');
      const expected=labels[active.key];
      assert.equal(source,typeof expected==='function'?expected(t):expected,'source at '+state.t+'s');
    }
  }
  assert.equal(creditAt({t:16.99}),labels.dawn);
  assert.equal(creditAt({t:17}),labels.wafer);
});
test('the new intro hands off to the score at ten seconds without restarting it',()=>{
  const p=player('ok');
  p.state.t=9.95;
  p.controls.resetMaster();
  p.intro.ended=true;
  Object.assign(p.controls.music,{readyState:4,currentTime:10});
  assert.equal(p.controls.masterTime(),10);
  p.state.t=10;
  p.controls.music={paused:false,readyState:4,currentTime:10.04};
  assert.equal(p.controls.masterTime(),10.04);
  assert.deepEqual(p.calls,['audio','video']);
});
test('the final intro frame dissolves over the first 1.15 seconds of the feature',()=>{
  const state={ready:false,t:9.99,play:true};
  const hold={style:{},dataset:{src:'media/last-0438.jpg'},hasAttribute(k){return !!this[k]}};
  const cinema={style:{}}, intro={paused:false,pause(){this.paused=true}};
  let active=false;
  const stage={classList:{toggle(key,on){active=on}}};
  const render=runInNewContext([
    section('const clamp=','const clock='),
    section('const introSec=','const dcExport='),
    section('function renderIntro(){','function fromJoin()'),
    'renderIntro'
  ].join('\n'),{state,stage,hold,cinema,intro});
  render();
  assert.equal(hold.src,'media/last-0438.jpg');
  assert.equal(hold.style.opacity,0);
  state.t=10;render();
  assert.equal(hold.style.opacity,1);
  assert.equal(cinema.style.opacity,1);
  state.t=10.575;render();
  assert.ok(active && Math.abs(cinema.style.opacity-.5)<1e-6);
  state.t=11.15;render();
  assert.equal(active,false);
});
test('chapter links use elapsed film time and land within their own chapter',()=>{
  const chapters=runInNewContext(section('const chapters=','const films=')+'\nchapters');
  assert.equal(chapters[0][0],0);
  assert.equal(chapters[1][0],10);
  assert.equal(chapters.at(-1)[0],274);
  for(const [i,[start,name,target]] of chapters.entries()){
    assert.ok(start<=target && target<(chapters[i+1]?.[0]??278),name);
  }
  for(const [,time,mm,ss] of html.matchAll(/<button data-go="([\d.]+)">[^<]*<small>(\d\d):(\d\d)<\/small>/g)){
    assert.equal(Math.floor(+time),Number(mm)*60+Number(ss));
  }
});
test('an interrupted video resumes once without a competing audio track',()=>{
  const p=player('ok');p.intro.paused=true;p.intro.onpause();
  assert.deepEqual(p.calls,['audio','video','stop','video']);
  assert.equal(p.state.muted,true);assert.equal(p.intro.paused,false);
});
test('two rejected plays leave the native movie and retry controls available',async()=>{
  const p=player('blocked');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(p.state.ready,true);assert.equal(p.direct.hidden,false);
  assert.equal(p.calls.filter(x=>x==='video').length,2);
});
test('touching or moving browser bars keeps playback, a vertical swipe pauses it',()=>{
  const p=player();
  const touch=y=>({target:{closest:()=>null},touches:[{clientX:25,clientY:y}]});
  p.listeners.touchstart(touch(100));
  p.controls.scrollY=84;p.listeners.scroll();p.listeners.touchmove(touch(98));
  assert.equal(p.state.play,true);
  p.listeners.touchmove(touch(60));assert.equal(p.state.play,false);
});
