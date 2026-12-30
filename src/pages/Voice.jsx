import { useRef, useState, useEffect } from 'react'
import { Mic2, Square } from 'lucide-react'
import { capture, format } from './voice.mjs'

export default function Voice({ change, locked }) {
  const ref = useRef(null)
  const [status, set] = useState('idle'),
    [message, warn] = useState(''),
    [url, listen] = useState('')
  useEffect(() => () => ref.current?.cancel(), [])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  function clear() {
    ref.current?.cancel()
    change(null)
    listen('')
    warn('')
    set('idle')
  }
  async function record() {
    clear()
    set('asking')
    const task = capture(
      window,
      (blob) => {
        listen(URL.createObjectURL(blob))
        change(blob)
        set('ready')
      },
      (e) => {
        warn(
          e.name === 'NotAllowedError'
            ? 'Micro refusé. Autorise-le dans ton navigateur ou importe un fichier.'
            : 'Micro indisponible. Réessaie ou importe un fichier.',
        )
        set('idle')
      },
    )
    ref.current = task
    if ((await task.start()) && ref.current === task) set('recording')
  }
  return (
    <section className="jamVoice">
      {format(window) ? (
        <>
          <p>
            Enregistre ta voix ici · 3 min maximum. Écoute ta prise avant de la
            publier.
          </p>
          {status === 'idle' && (
            <button disabled={locked} type="button" onClick={record}>
              <Mic2 size={17} />
              Activer le micro
            </button>
          )}
          {status === 'asking' && (
            <button type="button" onClick={clear}>
              Annuler la demande
            </button>
          )}
          {status === 'recording' && (
            <button type="button" onClick={() => ref.current.stop()}>
              <Square size={16} />
              Arrêter l’enregistrement
            </button>
          )}
          {url && (
            <>
              <audio controls src={url} />
              <button type="button" disabled={locked} onClick={record}>
                Recommencer
              </button>{' '}
              <button type="button" disabled={locked} onClick={clear}>
                Effacer la prise
              </button>
            </>
          )}
          <span role="alert">{message}</span>
        </>
      ) : (
        <p>
          Enregistrement indisponible sur ce navigateur. Importe ta voix depuis
          ton appareil.
        </p>
      )}
    </section>
  )
}
