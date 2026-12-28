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
const photos=await read(prefix+'photos/credits.json')
for(const c of photos)await access(prefix+'photos/'+c.file)
for(const iso of ['JPN','CAN','FIN','SGP','DNK','NOR'])await access(prefix+'places/'+iso+'.webp')
for(const f of ['intro','ending'])for(const ext of ['jpg','mp4'])await access(prefix+f+'.'+ext)
for(const doc of ['verification','verification-paths','archive','places','clips','retention','script']){
 const body=(await readFile('../docs/'+doc+'.md','utf8')).replaceAll('../web/public/edition/','./')
  .replace(/\[([^\]]+)\]\(\.\/clips\/[^)]+\)/g,'$1')
 await writeFile(prefix+doc+'.md',body)
}
const notes=['5만 달러, 그 이후  |  databrew','음악　Sound 오리지널 연주곡','영상은 아래 사진과 실사 영상의 일부를 확대·이동하고 색과 시간을 조정해 편집했습니다.']
for(const [film,ids] of [['인트로',['war','rebuild','radio','road','exports','digital','ship','port','metro']],['엔딩',['together']],['본문',['seoul84','port','digital','ship','exports','river']]]){
 notes.push('\n'+film)
 for(const id of ids){
  const c=photos.find(c=>c.file===id+'.webp')
  notes.push([c.title,c.date,c.author,c.source,c.license,c.licenseUrl].join(' · '))
 }
}
const clips=await readFile(prefix+'clips.md','utf8')
notes.push('\nPexels (https://www.pexels.com/license/)')
for(const line of clips.split('\n'))if(/\b(traffic|chips|sunset|walk|alley)\.mp4/.test(line))notes.push(line)
notes.push('\n도시 사진',await readFile(prefix+'places.md','utf8'))
await writeFile(prefix+'film-credits.txt',notes.join('\n\n'))
