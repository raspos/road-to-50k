import {readFile,writeFile,access} from 'node:fs/promises'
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
for(const ext of ['mp4','jpg'])await access(prefix+'intro-portrait.'+ext)
for(const name of ['score.m4a','explore.m4a','intro-last.jpg','intro-portrait-last.jpg', ...[1,2,3,4,5].map(i=>'bridge-'+i+'.mp4')])await access(prefix+name)
assert.equal(primary.default_peers.filter(c=>db.countries[c].first50).length,11)
assert.equal(primary.default_peers.filter(c=>db.countries[c].exits.length).length,7)
const photos=await read(prefix+'photos/credits.json')
for(const c of photos)await access(prefix+'photos/'+c.file)
for(const iso of ['JPN','CAN','FIN','SGP','IRL','NOR'])await access(prefix+'places/'+iso+'.webp')
for(const f of ['intro','ending'])for(const ext of ['jpg','mp4'])await access(prefix+f+'.'+ext)
for(const doc of ['verification','verification-paths','archive','places','clips','intro','history','industry','retention','ireland','script','cohort','outlook','conditions']){
 const body=(await readFile('../docs/'+doc+'.md','utf8')).replaceAll('../web/public/edition/','./')
  .replace(/\[([^\]]+)\]\(\.\/clips\/[^)]+\)/g,'$1')
 await writeFile(prefix+doc+'.md',body)
}
const notes=['5만 달러, 그 이후  |  databrew','음악　Sound 오리지널 연주곡', '독자가 조작하는 그래프를 자동재생에서도 그대로 사용합니다. 도시와 산업 현장은 자료화면입니다. 일본 편의 교차로와 유럽 편의 해안은 한국에서 촬영했습니다.',
 '인트로는 1950년 서울 기록영화, 합성한 먼지와 불빛, AI 재현 영상, 회로 그래픽, 한강 실사로 구성했습니다. 엔딩 마지막 장면에는 사진을 사용했습니다.',
 await readFile(prefix+'intro.md','utf8')]
for(const [film,ids] of [['엔딩',['together']],['본문',['seoul84','port','digital','ship','exports','river']]]){
 notes.push('\n'+film)
 for(const id of ids){
  const c=photos.find(c=>c.file===id+'.webp')
  notes.push([c.title,c.date,c.author,c.source,c.license,c.licenseUrl].join(' · '))
 }
}
const clips=await readFile(prefix+'clips.md','utf8')
notes.push('\nPexels (https://www.pexels.com/license/)')
for(const line of clips.split('\n'))if(/\b(sunset|walk|alley|harbor|han-dawn|night|hill|traffic|crossing|chips)\.mp4/.test(line))notes.push(line)
notes.push('\n도시 사진',await readFile(prefix+'places.md','utf8'))
await writeFile(prefix+'film-credits.txt',notes.join('\n\n'))
