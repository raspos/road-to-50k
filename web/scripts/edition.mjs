import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const prefix='public/edition/'
const read=async p=>JSON.parse(await readFile(p,'utf8'))
const db=await read(prefix+'paths.json'), primary=await read('public/data/road_to_50k_data.json')
assert.equal(db.meta.gni.collected_at,primary.metadata.sources['NY.GNP.MKTP.CD'].collected_at,'소득 자료의 기준 시점을 확인하세요.')
assert.equal(db.countries.KOR.latest,36957.67)
assert.equal(db.meta.entered,32);assert.equal(db.meta.exited,19)
assert.equal((await read(prefix+'retention.json')).meta.kept,8)
assert.equal((await read(prefix+'structure.json')).metrics.length,13)
const ireland=await read(prefix+'ireland.json')
assert.equal(ireland.meta.first50,2007)
assert.equal(ireland.meta.latestYear,db.meta.endYear)
assert.equal(primary.default_peers.filter(c=>db.countries[c].first50).length,11)
assert.equal(primary.default_peers.filter(c=>db.countries[c].exits.length).length,7)
for(const doc of ['verification','verification-paths','retention','ireland','cohort','outlook','conditions']){
 const body=(await readFile('../docs/'+doc+'.md','utf8')).replaceAll('../web/public/edition/','./')
  .replace(/\[([^\]]+)\]\(\.\/clips\/[^)]+\)/g,'$1')
 // Keep the cross-country methodology. The former edition's scenario and
 // shot list do not describe the 2027 experiment in the published cut.
 const page = doc !== 'verification' ? body : [
   body.split('## 6. 한국의 조건부 경로')[0].trimEnd().replace('5만 달러, 그 이후','5만 달러의 조건'),
   '## 6. 2027년 조건부 추산과 환율 실험',
   '2027년 수치는 정부의 명목 GDP 성장률 전망 등을 활용한 databrew의 조건부 추산이다. 5만 달러 달성은 정부의 공식 전망이 아니다. 1인당 명목 GNI 70,349,151.96원을 1,400원으로 환산하면 50,249.39달러다. 5만 달러와의 차이를 출발 금액으로 나눈 하락 여력은 0.4963%다. 국가의 위기 대응력이나 하락 확률을 나타내지 않는다.',
   '2028년과 2029년은 실험을 위한 가정이다. 실질 GDP와 GDP 디플레이터가 각각 연 2% 오르고 총인구는 연 0.1% 줄며 국외순수취본원소득은 명목 GDP 대비 약 1.315%로 고정했다. 원·달러 환율은 지정한 해에 1,400원에서 1,484원으로 오른 뒤 유지한다. 2028년에 환율이 바뀌면 그해 49,370달러, 2029년에 바뀌면 2028년에는 52,332달러다. 두 경우 모두 2029년에는 51,416달러다.',
   '[비교 대상과 관측 기간](cohort.md) · [2027년 계산 근거](outlook.md) · [전체 경제권 기록](verification-paths.md)\n'
 ].join('\n\n')
 await writeFile(prefix+doc+'.md',page)
}
// Analysis builds are independent of the local cache of the film media.
// The publication build verifies each actual file and its content hash.
const published=await read("approved.json")
for (const name of ['road-intro-0438.mp4','wafer.mp4','alley7.mp4','score-0438.m4a','serif.woff2','pretendard.woff2']) {
 assert(published.some(f=>f.file==='media/'+name && f.sha256.length===64))
}
