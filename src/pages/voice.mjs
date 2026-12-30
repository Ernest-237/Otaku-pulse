export const formats = [
  'audio/webm;codecs=opus',
  'audio/mp4',
  'audio/ogg;codecs=opus',
]
export function format(env) {
  return (
    env.isSecureContext &&
    env.navigator?.mediaDevices?.getUserMedia &&
    formats.find((t) => env.MediaRecorder?.isTypeSupported?.(t))
  )
}
export function capture(env, onReady, onError) {
  let ended = false,
    stream,
    rec,
    timer
  const chunks = []
  function release() {
    clearTimeout(timer)
    stream?.getTracks().forEach((track) => track.stop())
    stream = null
  }
  function fail(e) {
    release()
    if (!ended) onError(e)
    ended = true
  }
  function stop() {
    try {
      if (rec?.state === 'recording') rec.stop()
    } catch (e) {
      fail(e)
    } finally {
      release()
    }
  }
  return {
    async start() {
      try {
        const mimeType = format(env)
        if (!mimeType) throw Error('Unsupported')
        stream = await env.navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        })
        if (ended) {
          release()
          return false
        }
        rec = new env.MediaRecorder(stream, {
          mimeType,
          audioBitsPerSecond: 96000,
        })
        rec.ondataavailable = (e) => {
          if (e.data.size) chunks.push(e.data)
        }
        rec.onerror = fail
        rec.onstop = () => {
          release()
          if (ended) return
          if (!chunks.length) return fail(Error('Empty'))
          ended = true
          onReady(new Blob(chunks, { type: mimeType.split(';')[0] }))
        }
        rec.start()
        timer = setTimeout(stop, 180000)
        return true
      } catch (e) {
        fail(e)
        return false
      }
    },
    stop,
    cancel() {
      ended = true
      stop()
    },
  }
}
