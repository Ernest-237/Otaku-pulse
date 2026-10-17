import { useEffect, useState } from 'react'
import { ExternalLink, Headphones, Play } from 'lucide-react'
import { useApi } from '../../../hooks/useApi'
import { request } from '../../../api'
import { useLang } from '../../../contexts/LangContext'
import styles from './Soundtracks.module.css'
import Modal from '../../../components/ui/Modal'
import { useMusicControls } from '../../../contexts/MusicContext'

export default function Soundtracks() {
  const { lang } = useLang()
  const fr = lang === 'fr'
  const [kind, setKind] = useState('OP')
  const [search, setSearch] = useState('')
  const [count, setCount] = useState(6)
  const [selected, setSelected] = useState(null)
  const [playbackError, setPlaybackError] = useState(false)
  const { pauseForOverride, resumeFromOverride } = useMusicControls()
  useEffect(() => {
    if (!selected) return
    pauseForOverride()
    return () => resumeFromOverride()
  }, [selected, pauseForOverride, resumeFromOverride])
  const { data, loading, error, refresh } = useApi(
    () => request('GET', '/api/anime/themes', null, false),
    []
  )
  const themes = (data?.themes || []).filter(
    (t) =>
      t.kind === kind &&
      `${t.title} ${t.animeTitle}`.toLowerCase().includes(search.toLowerCase())
  )
  return (
    <section id="soundtracks" className={styles.section}>
      <div className={`container ${styles.layout}`}>
        <div className={styles.intro}>
          <Headphones size={26} />
          <span>OTAKU SOUNDTRACKS</span>
          <h2>
            {fr
              ? 'Les premières notes.\nToute l’émotion.'
              : 'The first notes.\nAll the emotion.'}
          </h2>
          <p>
            {fr
              ? 'Ces génériques qu’on ne passe jamais. Explore les openings et endings et lance les vidéos disponibles sans quitter ta sélection.'
              : 'The themes you never skip. Explore openings and endings and play available videos from your selection.'}
          </p>
          <small>
            {fr
              ? 'Catalogue automatique · Jikan / AnimeThemes · Sélections Otaku Pulse'
              : 'Automatic catalogue · Jikan / AnimeThemes · Otaku Pulse selections'}
          </small>
        </div>
        <div className={styles.library}>
          <div className={styles.controls}>
            <div>
              {['OP', 'ED'].map((k) => (
                <button
                  key={k}
                  aria-pressed={kind === k}
                  className={kind === k ? styles.active : ''}
                  onClick={() => {
                    setKind(k)
                    setCount(6)
                  }}
                >
                  {k === 'OP' ? 'Openings' : 'Endings'}
                </button>
              ))}
            </div>
            <input
              aria-label={fr ? 'Rechercher un générique' : 'Search a theme'}
              placeholder={fr ? 'Titre ou animé…' : 'Song or anime…'}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setCount(6)
              }}
            />
          </div>
          {loading ? (
            <p className={styles.empty} role="status">
              {fr ? 'La sélection arrive…' : 'Loading the selection…'}
            </p>
          ) : error ? (
            <div className={styles.empty}>
              <p>
                {fr
                  ? 'Le catalogue est momentanément indisponible.'
                  : 'The catalogue is temporarily unavailable.'}
              </p>
              <button onClick={refresh}>
                {fr ? 'Réessayer' : 'Try again'}
              </button>
            </div>
          ) : !themes.length ? (
            <p className={styles.empty}>
              {search
                ? fr
                  ? 'Aucun résultat pour cette recherche.'
                  : 'No matching themes.'
                : fr
                  ? 'Les génériques apparaîtront après leur première synchronisation.'
                  : 'Themes will appear after the first sync.'}
            </p>
          ) : (
            themes.slice(0, count).map((t, i) => (
              <div
                key={t.id}
                className={styles.track}
              >
                <span className={styles.number}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div>
                  <strong>{t.title}</strong>
                  <span>
                    {t.animeTitle}{t.artist ? ` · ${t.artist}` : ''}
                  </span>
                </div>
                {t.videoId || t.videoUrl ? <button className={styles.play} aria-label={`${fr ? 'Lire' : 'Play'} ${t.title}`} onClick={() => { setPlaybackError(false); setSelected(t) }}><Play size={16} /> {fr ? 'Lire' : 'Play'}</button> : null}
                <a href={t.url} target="_blank" rel="noreferrer" className={styles.external} aria-label={`${t.videoId || t.videoUrl ? (fr ? 'Ouvrir la source de' : 'Open source for') : (fr ? 'Rechercher la vidéo de' : 'Search video for')} ${t.title}`}><ExternalLink size={16} />{!t.videoId && !t.videoUrl && <span>{fr ? 'Rechercher' : 'Search'}</span>}</a>
              </div>
            ))
          )}
          {themes.length > count && (
            <button
              className={styles.more}
              onClick={() => setCount((c) => c + 6)}
            >
              {fr ? 'Voir plus' : 'Show more'}
            </button>
          )}
        </div>
      </div>
      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title={selected?.title || 'Soundtrack'} wide>
        {selected && <div className={styles.player}>
          <p>{selected.animeTitle}{selected.artist ? ` · ${selected.artist}` : ''}</p>
          {selected.videoId ? <iframe key={selected.id} title={selected.title} src={`https://www.youtube-nocookie.com/embed/${selected.videoId}`} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <video key={selected.id} controls playsInline preload="metadata" src={selected.videoUrl} onError={() => setPlaybackError(true)} />}
          {playbackError && <p role="alert">{fr ? 'Cette vidéo est indisponible. Tu peux ouvrir la source ci-dessous.' : 'This video is unavailable. Open the source below.'}</p>}
          <a href={selected.url} target="_blank" rel="noreferrer">{fr ? 'Ouvrir la vidéo sur le site source ↗' : 'Open video on source website ↗'}</a>
        </div>}
      </Modal>
    </section>
  )
}
