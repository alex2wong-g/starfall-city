// Optional mastering pass. Builds use the checked-in MP3s, not the private WAVs.
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'
import { tracks } from '../src/tracks.js'

const cuts = {
  'bridge-2': [0, 147.1],
  'bridge-1': [0, 146.5],
  'flight-1': [2.38, 147.38],
  'flight-2': [0, 147],
  'temple-2': [0, 148.6],
  'temple-1': [0, 145.78],
  'garden-1': [0.36, 119.65],
  'garden-2': [0, 117.65]
}
function measure(file) {
  const result = spawnSync(
    ffmpeg.path,
    ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  )
  if (result.status) throw Error(result.stderr.toString())
  const text = result.stderr.toString()
  const level = Number(text.match(/I:\s+([-\d.]+) LUFS/)[1])
  const peak = Number(text.match(/Peak:\s+([-\d.]+)/)[1])
  return { level, peak }
}
mkdirSync('src/audio', { recursive: true })
for (const [i, track] of tracks.entries()) {
  const file = 'sources/audio/haimian/' + track.id + '.wav'
  const out = 'src/audio/' + track.id + '.mp3'
  const [start, end] = cuts[track.id]
  const input = measure(file)
  // Compensate for the small measured loss of the MP3 encode.
  const filter = [
    'atrim=start=' + start + ':end=' + end,
    'asetpts=PTS-STARTPTS',
    'afade=t=in:d=0.015',
    'afade=t=out:st=' + (end - start - 0.42) + ':d=0.42',
    'volume=' + (-17.55 - input.level).toFixed(2) + 'dB',
    'alimiter=limit=0.73:level=false:attack=5:release=95'
  ]
  execFileSync(ffmpeg.path, [
    '-loglevel',
    'error',
    '-y',
    '-i',
    file,
    '-map_metadata',
    '-1',
    '-map',
    '0:a:0',
    '-af',
    filter.join(','),
    '-c:a',
    'libmp3lame',
    '-b:a',
    '128k',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-id3v2_version',
    '3',
    '-metadata',
    'album=星夜之城 · 画中漫游',
    '-metadata',
    'track=' + (i + 1),
    '-metadata',
    'title=' + track.title + ' · ' + track.name,
    '-metadata',
    'artist=海绵音乐 AI · SeedMusic 1.0',
    '-metadata',
    'comment=AI-generated instrumental for Starfall City',
    out
  ])
  const { level, peak } = measure(out)
  console.log(
    track.id,
    (end - start).toFixed(2) + 's',
    input.level + ' -> ' + level + ' LUFS',
    peak + ' dBTP',
    statSync(out).size
  )
  if (peak > -1 || Math.abs(level + 18) > 0.55 || Math.abs(end - start - track.seconds) > 0.55)
    throw Error('Check ' + track.id)
}
