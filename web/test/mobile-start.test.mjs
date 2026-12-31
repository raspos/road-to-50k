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
      for(const file of ['road-intro-0728.mp4','score-0728.m4a','dawn.mp4','alley7.mp4']){
        const base=hostname==='50k.databrew.co.kr'?'https://d1d507vi0zco0x.cloudfront.net/':'';
        assert.equal(scope.mediaSource({dataset:{src:'media/'+file}}),base+(compactMedia?'media/mobile/':'media/')+file);
      }
    }
  }
});
function player(outcome='pending') {
  const calls=[], timers=new Map(), listeners={};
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
  const controls={state,intro,compactMedia:true,window:{addEventListener:(k,fn)=>{listeners[k]=fn}},
    id:k=>k==='intro'?intro:k==='state'?status:k==='direct'?direct:null,
    document:{hidden:false},drawer:{open:false},stage:{classList:{add(){}}},
    now:()=>0,performance:{now:()=>1},expectedY:0,extent:40000,scrollY:0,
    requestAnimationFrame(){},cancelAnimationFrame(){},raf:0,lastPointer:0,autoEpoch:0,
    musicStart(){calls.push('audio')},musicStop(){calls.push('stop')},
    syncButtons(){},render(){},tick(){},music:{paused:true},
    setTimeout(fn,ms){timers.set(ms,fn);return ms},clearTimeout(key){timers.delete(key)},
    move(){state.play=false},pause(){state.play=false;controls.clearWaiting()}
  };
  runInNewContext([
    section('const introSec=','const stage=id('),
    section("const intro=id('intro')",'function renderIntro()'),
    section('function play(){','function move(t,'),
    section('function intervene(){',"window.addEventListener('resize'"),
    section('function beginFilm(event){',"startButton.addEventListener('click'")
  ].join('\n'),controls);
  controls.beginFilm({});
  return {controls,state, calls, timers, status,direct,intro,listeners};
}

test('one activation starts both media immediately and a decoded frame clears the timeout',()=>{
  const p=player('ok');
  p.controls.beginFilm({});
  assert.deepEqual(p.calls,['audio','video']);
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
  section('const introSec=','const stage=id('),
  'state=>{const t=state.t-introSec;',
  section('const label=state.ready||t<0?', 'once(credit,'),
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
test('every visible shot in chapters 1–3 keeps its source through both fades',()=>{
  const state={ready:false,play:true,t:10};
  const {films,paintFilm}=runInNewContext([
    section('const clamp=','const clock='),
    section('function visible(el,v){','const show='),
    section('const films=','].map(([key,a,b])=>{')+'];',
    section('function paintFilm(f,t){','function syncButtons()'),
    '({films,paintFilm})'
  ].join('\n'),{state,masterWaiting:false,mediaSource:()=>''});
  const labels={
    dawn:'한강 · 85 Trol / Pexels',wafer:'웨이퍼 · AI 재현 / databrew',
    ship:'항만 · Glenn Langhorst / Pexels',street:'서울 · ONE LEE / Pexels',
    train:'도쿄 · Edgar C / Pexels',people:'시부야 · Sheraz Khan / Pexels',
    after:'시부야 · Sheraz Khan / Pexels'
  };
  const shots=films.filter(([key])=>key in labels).map(([key,a,b])=>({
    key,a,b,last:-1,el:{style:{}},still:{hasAttribute:()=>true},
    video:{paused:false,readyState:4,currentTime:0,hasAttribute:()=>false,pause(){}}
  }));
  assert.equal(shots.length,Object.keys(labels).length);
  for(let frame=300;frame<160*30;frame++){
    state.t=frame/30;
    for(const shot of shots)paintFilm(shot,state.t-10);
    const visible=shots.filter(({el})=>el.style.visibility==='visible');
    if(visible.length){
      const source=creditAt(state);
      assert.ok(visible.some(({key})=>source===labels[key]),'source at '+state.t+'s: '+source);
    }
  }
  assert.equal(creditAt({t:19.99}),labels.dawn);
  assert.equal(creditAt({t:20}),labels.wafer);
});
test('the new intro hands off to the score at ten seconds without restarting it',()=>{
  const p=player('ok');
  p.state.t=9.95;
  p.controls.resetMaster();
  p.intro.ended=true;
  assert.equal(p.controls.masterTime(),10);
  p.state.t=10;
  p.controls.music={paused:false,readyState:4,currentTime:10.04};
  assert.equal(p.controls.masterTime(),10.04);
  assert.deepEqual(p.calls,['audio','video']);
});
test('the final intro frame dissolves over the first 1.15 seconds of the feature',()=>{
  const state={ready:false,t:9.99,play:true};
  const hold={style:{},dataset:{src:'media/last-0728.jpg'},hasAttribute(k){return !!this[k]}};
  const cinema={style:{}}, intro={paused:false,pause(){this.paused=true}};
  let active=false;
  const stage={classList:{toggle(key,on){active=on}}};
  const render=runInNewContext([
    section('const clamp=','const clock='),
    section('const introSec=','const stage=id('),
    section('function renderIntro(){','function fromJoin()'),
    'renderIntro'
  ].join('\n'),{state,stage,hold,cinema,intro});
  render();
  assert.equal(hold.src,'media/last-0728.jpg');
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
  assert.equal(chapters.at(-1)[0],434);
  for(const [i,[start,name,target]] of chapters.entries()){
    assert.ok(start<=target && target<(chapters[i+1]?.[0]??448),name);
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
