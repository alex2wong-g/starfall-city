import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { stat } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
export async function record(page, file, duration, fps, title) {
  const proc = spawn(
    ffmpeg.path,
    [
      '-y',
      '-v',
      'error',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-framerate',
      String(fps),
      '-i',
      'pipe:0',
      '-an',
      '-vf',
      'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libx264',
      '-crf',
      '21',
      '-maxrate',
      '12M',
      '-bufsize',
      '20M',
      '-preset',
      'medium',
      '-threads',
      '6',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=' + title,
      file
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] }
  )
  const closed = once(proc, 'close')
  let count = 0
  await page.exposeFunction('pushFrame', async data => {
    if (!proc.stdin.write(Buffer.from(data, 'base64'))) await once(proc.stdin, 'drain')
    if (++count % (fps * 5) === 0) console.log(count / fps, 'seconds rendered')
  })
  try {
    for (let j = 0; j < duration; j++) {
      await page.evaluate(
        async ({ fps, j }) => {
          for (let i = 0; i < fps; i++) {
            if (window.storyFrame) window.storyFrame(j * fps + i)
            else art.paintFrame(i + j ? 1 / fps : 0)
            await window.pushFrame(
              (window.movieCanvas || art.canvas).toDataURL('image/jpeg', 0.966).split(',')[1]
            )
          }
        },
        { fps, j }
      )
    }
  } finally {
    proc.stdin.end()
  }
  assert.equal((await closed)[0], 0)
  console.log('Video bytes', (await stat(file)).size, 'frames', count)
  assert.equal(count, duration * fps)
}
