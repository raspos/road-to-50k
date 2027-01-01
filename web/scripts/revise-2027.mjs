// Apply the 2027-01 data revision to the existing film, keeping its clock and media.
export function revise(html, outlook, annual) {
  const original = html;
  if (!Array.isArray(annual) || annual.length !== 2 || annual[0].y !== 2025 ||
      annual[1].y !== 2026 || Math.round(annual[1].chip/1e8)!==5342 ||
      Math.round(annual[1].pct*10)!==448) throw Error('Wrong annual series');
  const required=(pattern,to)=>{
    const next=html.replace(pattern,to);
    if(next===html)throw Error('Film markup changed. Check '+String(pattern).slice(0,90));
    html=next;
  };
  const replace=(a,b)=>{ html=html.replaceAll(a,b); };
  const inline = (name,edit)=>{
    const re=new RegExp('(const\\s+'+name+'\\s*=\\s*)(\\{[^\\n]+\\})(;?)');
    required(re,(_,prefix,json,suffix)=>{
      const obj=JSON.parse(json);
      edit(obj);
      return prefix+JSON.stringify(obj)+suffix;
    });
  };
  inline('DATA',d=>{
    if(!d.o?.population2027||!d.trade)throw Error('Check DATA');
    d.o=outlook;
    delete d.trade;
    d.exportsAnnual=annual;
  });
  required('const {o,countries,trade}=DATA;', 'const {o,countries,exportsAnnual}=DATA;\nconst trade=exportsAnnual.map(row=>row.chip/1e8);');
  if(/const\s+dSix\s*=/.test(html))inline('dSix',d=>{delete d.exports9});
  replace('data-sheet="nine"','data-sheet="annual26"');
  replace("'nine'","'annual26'");
  replace('2026년 1~9월','2026년 한 해');
  replace('3,403','5,342');
  replace('아홉 달 만에 전년 한 해의 두 배에 육박했다.','반도체 수출이 전년의 3.08배로 늘었다.');
  replace('산업통상부 · 기간별 누계','산업통상부 · 2026년 연간 잠정치');
  replace('2026년 첫 아홉 달','2026년 반도체 수출 잠정치');
  replace('반도체 수출의 두 기간','두 해의 반도체 수출액');
  replace('2025년 1~12월','2025년 한 해');
  replace('/172316/view','/172611/view');
  html=html.replace(/'<p>2026년 9월까지의 누계가[^\n]+/, "'<p>2026년 연간 잠정치는 전년의 '+dec(trade[1]/trade[0])+'배다. 증가율은 208.1%다.</p>'+");
  replace('각 연도 1~9월 누계','연간 기준 · 2026년 잠정');
  replace('수출액 100달러 중 42달러가 반도체였다.','수출액 100달러 중 약 45달러가 반도체였다.');
  replace('관세청 · 한국무역협회 K-stat　MTI 831','산업통상부 · 2026년 연간 잠정치');
  replace('같은 아홉 달의 반도체 수출','반도체의 연간 수출 비중');
  if(html.includes('const [a,b]=dSix.exports9;')){
    required(/const \[a,b\]=dSix\.exports9;[\s\S]*?(?=\n\s*\}else if\(key===)/,
    "const [a,b]=exportsAnnual;\n"+
    "  out=title('전체 수출에서 반도체가 차지한 비중')+'<p>한 해의 반도체 수출액을 같은 해의 총수출액으로 나눴다. 두 해의 비중 차이는 약 '+dec(b.pct-a.pct,1)+'%포인트다.</p>'+\n"+
    "   compareTable(['연간 수출액','2025년','2026년 잠정'],[['반도체(억 달러)',...[a,b].map(r=>int(r.chip/1e8))],['전체(억 달러)',...[a,b].map(r=>int(r.total/1e8))],['비중',...[a,b].map(r=>dec(r.pct,1)+'%')]])+\n"+
    "   '<p>수출액에는 수입 부품의 가치도 포함된다. 이 비중만으로 국내 부가가치나 국민소득에 기여한 정도를 판단할 수 없다.</p>'+\n"+
    "   src(sLink('https://www.motir.go.kr/kor/article/ATCL3f49a5a8c/172611/view','산업통상부 · 2026년 연간 수출입 동향, 2027년 1월 1일'))+go('six','6장 자료와 가정');");
  }
  replace('dSix.exports9','exportsAnnual');
  required('min="1350" max="1450" step="1"', 'min="1300" max="1550" step="0.1"');
  replace('id="xFx" min="1300" max="1550" step="1"', 'id="xFx" min="1300" max="1550" step="0.1"');
  replace('data-rate="1350">1,350원','data-rate="1320">1,320원');
  required(/const autoRate=t=>Math\.round\(1400\+50\*ramp\(([\d.]+),([\d.]+),t\)\);/,(_,a,b)=>
    "const fxLabel=n=>Number.isInteger(n)?int(n):dec(n,1);\n"+
    "const autoRate=t=>Math.round(1320+80*ramp("+(+a-4.5)+","+(+a-1.7)+",t)+50*ramp("+a+","+b+",t));");
  required("(n-1350)+'%'", "(100*(n-rate.min)/(rate.max-rate.min))+'%'");
  required('state.rate=clamp(Math.round(n),1350,1450);','state.rate=clamp(Math.round(n*10)/10,+rate.min,+rate.max);fLoss=0;');
  replace('int(n)+\'원','fxLabel(n)+\'원');
  replace("int(fx)+'원","fxLabel(fx)+'원");
  replace("int(rate)+'원","fxLabel(rate)+'원");
  replace("k==='fx'?int(value)","k==='fx'?fxLabel(value)");
  replace('Math.abs(delta)/2200*(mobile.matches?15:15.5)','Math.abs(delta)/4700*(mobile.matches?13:12)');
  replace("t<31.8?'5만 달러를 조금 넘는다.':t<36.35?'환율만 바꿔 보면': '원화 기준 국민소득은 그대로다.'",
          "n===1320?'1,320원이라면 5만 달러를 넘는다.':n===1400?'1,400원이라면 약 '+int(delta)+'달러 높다.':n===1450?'원화 기준 국민소득은 그대로다.':'환율만 바꿔 보면'");
  replace("(state.play?'원화 기준 국민소득은 그대로다.':'5만 달러보다 '+dec(Math.abs(delta))+'달러 '+(below?'낮다.':'높다.'))", "('5만 달러보다 '+dec(Math.abs(delta))+'달러 '+(below?'낮다.':'높다.'))");
  required("'<h3>원화 기준 국민총소득은 어떻게 구했나", 
    "'<h3>왜 1,400원일까?</h3><p>5만 달러의 경계에 가까운 1,400원을 비교 기준으로 골랐다. 2027년 연평균 환율을 예측한 값은 아니다. 2026년 12월 31일 오후 3시 30분 종가 1,325.9원도 한 해 평균이 그 수준이라고 가정할 때만 비교할 수 있다.</p>'+\n"+
    "  compareTable(['연평균 가정','1인당 GNI','5만 달러와 차이'],[1320,1325.9,1400,1450].map(v=>[fxLabel(v)+'원',dec(won/v)+'달러',(won/v>=50000?'+':'')+dec(won/v-50000)+'달러']))+\n"+
    "  '<p class=\"sub\">한국은행 ECOS 731Y003 · 2026년 오후 3시 30분 종가 252개 단순평균 '+dec(o.fx2026)+'원</p>'+\n"+
    "  '<h3>원화 기준 국민총소득은 어떻게 구했나");
  replace('249달러의 여유','환율에 따른 차이');
  replace('rate=manual?(state.rate??1400):1400','rate=state.rate??1400');
  replace("Math.abs(gap)/2200*6","Math.abs(gap)/5200*6");
  replace('id="fReduce" class="range" type="range" step="0.01" min="0" max="2"', 'id="fReduce" class="range" type="range" step="0.01" min="0" max="8"');
  replace('(loss/2)*100',"(loss/+id('fReduce').max)*100");
  replace('s.fx??state.rate??1400','state.rate??1400');
  replace('state.six={fx:null,real:', 'state.six={real:');
  replace('state.six[field]=+box.value;render()', "if(field==='fx'){state.rate=+box.value;fLoss=0}else state.six[field]=+box.value;render()");
  replace('resetSix();state.six.fx=1400;render()', 'resetSix();state.rate=1400;fLoss=0;render()');
  replace('작품의 기본 가정인 1,400원에서','예를 들어 5만 달러 경계에 가까운 1,400원에서');
  replace('int(switchAt?Math.abs(gap):a[0])', "(Math.abs(gap)<1?dec:int)(switchAt?Math.abs(gap):a[0])");
  replace('manual&&Math.abs(gap)<1','Math.abs(gap)<1');
  replace("(manual?dec(Math.abs(gap)):'약 '+int(Math.abs(gap)))", "(manual||Math.abs(gap)<1?dec(Math.abs(gap)):'약 '+int(Math.abs(gap)))");
  replace("dec(fall,1)+'% 줄면", "dec(fall,fall<.1?3:1)+'% 줄면");
  replace("int(a[0]),fs,", "(Math.abs(gap)<1?dec:int)(a[0]),fs,");
  if(!html.includes('5,342') || !html.includes('약 45달러') ||
     !html.includes('fxLabel') || !html.includes('Math.round(n*10)/10') ||
     !html.includes('fLoss=0') || !/\b(?:let|var)\b[^\n]*\bfLoss\s*=/.test(html) ||
     !html.includes("n===1320?") || !html.includes('const {o,countries,exportsAnnual}=DATA;') ||
     !html.includes('연간 기준 · 2026년 잠정') || html.includes('dSix.exports9') ||
     html.includes('state.six.fx=1400') || html.includes('s.fx??state.rate') ||
     !html.includes('rate=state.rate??1400,baseline=won/rate'))throw Error('Film variant requires manual review');
  if(/(3,403|아홉 달|42달러가 반도체|exports9|1~9월|2026년 9월까지|1350,1450|1,350원|172316\/view|2026-12-21"|1432\.47)/.test(html))throw Error('Check stale labels before publishing');
  const media=s=>s.match(/(?:src|poster)="[^"]*"/g)?.join('|');
  if(media(original)!==media(html))throw Error('Media changed');
  return html;
}
