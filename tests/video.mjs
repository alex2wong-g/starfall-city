import { spawnSync } from 'node:child_process'
import { stat, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
const report = []
for (const [name, seconds, audio] of [
  ['双境漫游', 32, true],
  ['星夜之城', 52, false]
]) {
  const file = 'preview/' + name + '.mp4'
  const args = [
    '-nostdin',
    '-hide_banner',
    '-xerror',
    '-i',
    file,
    '-vf',
    'blackdetect=d=0.12:pix_th=0.08,freezedetect=n=0.003:d=0.5',
    ...(audio ? ['-af', 'volumedetect'] : []),
    '-f',
    'null',
    '-'
  ]
  const p = spawnSync(ffmpeg.path, args, { encoding: 'utf8', maxBuffer: 1 << 20 })
  const log = p.stderr
  if (p.status !== 0) console.error(log.slice(-500))
  assert.equal(p.status, 0)
  assert.match(log, /Video: h264.*1920x1080.*30 fps/)
  assert(log.includes('Duration: 00:00:' + seconds + '.00'))
  assert(!/black_start:|freeze_start:|corrupt decoded frame/i.test(log))
  assert.equal(log.includes('Audio: aac'), audio)
  const count = Number([...log.matchAll(/frame=\s*(\d+)\s/g)].at(-1)[1])
  assert.equal(count, 30 * seconds)
  const volume = audio ? Number(log.match(/max_volume:\s*(-?[\d.]+)/)[1]) : null
  assert(!audio || (volume < 0 && volume > -21))
  report.push({ file, frames: count, seconds, audio, peakDB: volume, bytes: (await stat(file)).size })
}
console.table(report)
await writeFile('checks/media.json', JSON.stringify(report, null, 2))
