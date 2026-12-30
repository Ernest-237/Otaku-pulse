import Voice from './Voice.jsx'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Mic2,
  Brush,
  Drama,
  Brain,
  Trophy,
  X,
  Star,
  Ticket,
  Heart,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { request, API_BASE } from '../api'

import './Contest.css'

const demo =
  import.meta.env.VITE_CONTEST_PREVIEW === '1' &&
  location.hostname === '127.0.0.1'
const base = '/api/contest'
const cats = [
  ['Chant', Mic2, 'Monte le son', 'Micro ou fichier', '#ffb29d'],
  ['Quiz', Brain, 'Teste ta culture', '10 questions • 1 essai', '#c1b6ff'],
  ['Dessin', Brush, 'Trace ton univers', 'JPG ou PNG', '#f9d46a'],
  ['Cosplay', Drama, 'Incarne ton héros', 'JPG, PNG ou MP4', '#a5dfc8'],
]
function Badge() {
  return (
    <svg
      className="pulseArt"
      aria-hidden="true"
      viewBox="0 0 380 280"
      fill="#fff5d9"
      stroke="#143c32"
      strokeWidth="6"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g transform="rotate(-10 189 140)">
        <path
          fill="#ffc95d"
          stroke="#fff5d9"
          strokeWidth="10"
          d="M38 123 82 99 66 31 130 58 173 8 204 52 281 28 272 83 359 103 317 157 342 221 266 216 226 266 173 228 107 260 103 208 25 211 65 160Z"
        />
        <path d="M89 147 98 49Q101 33 119 50L161 81Q190 74 211 81L257 53Q274 44 272 62L278 146C309 253 52 246 89 147Z" />
        <path
          fill="#ff927c"
          stroke="none"
          d="M111 98 114 63 141 86ZM235 89 258 69 261 110Z"
        />
        <path
          fill="none"
          strokeWidth="10"
          d="M83 149Q61 18 182 24Q298 22 291 151"
        />
        <g fill="#ef785e">
          <rect x="63" y="117" width="37" height="67" rx="16" />
          <rect x="271" y="117" width="37" height="67" rx="16" />
        </g>
        <path strokeWidth="9" d="m132 127 20 7-19 8m82-5q12-19 24 0" />
        <path fill="#fa8569" d="M166 152Q180 161 202 151Q186 201 166 152Z" />
        <path stroke="#fa8569" strokeWidth="9" d="M124 157h16m89 0h16" />
        <g transform="rotate(30 229 210)">
          <rect x="220" y="197" width="26" height="67" rx="10" fill="#ad99ff" />
          <circle cx="233" cy="190" r="26" fill="#315f51" />
          <path stroke="#fff" strokeWidth="4" d="M214 186h38" />
        </g>
        <ellipse cx="195" cy="220" rx="27" ry="20" />
      </g>
      <path
        fill="white"
        d="m47 48 6 17 18 6-18 6-6 18-6-18-17-6 17-6zm278 121 7 22 22 7-22 7-7 22-7-22-22-7 22-7Z"
      />
    </svg>
  )
}
const dismissedKey = 'op_fandom_jan2027_closed'
export function ContestInvite() {
  const { pathname } = useLocation()
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    setVisible(false)
    if (pathname !== '/' || localStorage.getItem(dismissedKey)) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        const d = await request('GET', base, null, false)
        if (
          active &&
          ['waiting', 'entries'].includes(d.phase) &&
          !localStorage.getItem(dismissedKey)
        )
          setVisible(period(d.settings))
      } catch {}
    }, 1800)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [pathname])
  function dismiss() {
    setVisible(false)
    localStorage.setItem(dismissedKey, '1')
  }
  useEffect(() => {
    if (!visible) return
    const esc = (e) => {
      if (e.key === 'Escape') dismiss()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [visible])
  if (!visible || pathname !== '/') return null
  return (
    <aside className="opJam jamInvite" aria-label="Invitation Fandom">
      <Link to="/fandom?tab=concours" onClick={dismiss}>
        <Badge />
        <span>
          <small>FANDOM • CONCOURS</small>
          <b>À toi la scène !</b>
          {visible}
          <br />
          Cameroun, toutes les régions ↗
        </span>
      </Link>
      <button
        className="jamX"
        aria-label="Fermer l’invitation"
        onClick={dismiss}
      >
        <X size={18} />
      </button>
    </aside>
  )
}
function period(s) {
  const first = display(s.start),
    last = display(Date.parse(s.deadline) - 1)
  return (
    'Du ' +
    (first.slice(first.indexOf(' ')) === last.slice(last.indexOf(' '))
      ? first.split(' ')[0]
      : first) +
    ' au ' +
    last
  )
}
const labels = {
  start: 'Ouverture',
  deadline: 'Fin des dépôts (exclue)',
  close: 'Fin des votes (exclue)',
  rules: 'Classement',
  ties: 'Égalités',
  sharing: 'Partage en équipe',
  instructions: 'Coordonnées de paiement vérifiées',
  whatsapp: 'WhatsApp du site',
  email: 'Courriel du site',
  first: '1er prix',
  second: '2e prix',
  third: '3e prix',
  extra: 'Dès la 4e place',
  bonus: 'OWE illimité • trois premiers',
}
const localDate = (v) =>
  v ? new Date(Date.parse(v) + 3600000).toISOString().slice(0, 16) : ''
const display = (v) =>
  new Date(v).toLocaleDateString('fr-FR', {
    timeZone: 'Africa/Douala',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
function Settings({ settings, post }) {
  return (
    <details>
      <summary>Paramètres du concours</summary>
      <form
        className="jamGrid"
        onSubmit={(e) => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          for (const k of ['start', 'deadline', 'close'])
            if (data[k]) data[k] += ':00+01:00'
          post('/settings', data)
        }}
      >
        {Object.entries(labels).map(([k, l]) => {
          const date = ['start', 'deadline', 'close'].includes(k)
          return (
            <label key={k}>
              {l}
              {date ? ' • heure du Cameroun' : ''}
              <input
                readOnly={
                  !demo &&
                  (date || ['instructions', 'whatsapp', 'email'].includes(k))
                }
                name={k}
                type={date ? 'datetime-local' : 'text'}
                defaultValue={date ? localDate(settings[k]) : settings[k]}
              />
            </label>
          )
        })}
        <button>Enregistrer</button>
      </form>
    </details>
  )
}
function Media({ row }) {
  const [src, set] = useState('')
  useEffect(() => {
    if (!row.mime) return
    let active = true,
      url
    const path = API_BASE + base + '/' + row.id + '/media'
    if (row.state !== 'hidden') {
      set(path)
      return
    }
    fetch(path, {
      headers: { Authorization: 'Bearer ' + localStorage.getItem('op_token') },
    })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (active && b) {
          url = URL.createObjectURL(b)
          set(url)
        }
      })
      .catch(() => {})
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [row.id, row.mime, row.state])
  if (!src) return null
  return row.mime.startsWith('image') ? (
    <img loading="lazy" src={src} alt={row.alias} />
  ) : row.mime.startsWith('video') ? (
    <video controls preload="metadata" src={src} />
  ) : (
    <audio controls preload="none" src={src} />
  )
}
function Contribution({ row, desk, post, error }) {
  const [voice, change] = useState(null),
    [recording, mode] = useState(row.category === 'Chant')
  const [busy, set] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (
          !confirm(
            'Publier dans la galerie publique ? Un seul dépôt par participation.',
          )
        )
          return
        const form = new FormData(e.currentTarget)
        const path = '/' + row.id + '/submit'
        if (row.category === 'Quiz')
          return post(path, {
            answers: desk.questions.map((_, i) => Number(form.get('q' + i))),
          })
        const file = recording ? voice : form.get('file')
        if (!file?.size || file.size > 10485760)
          return error('Choisis un fichier de 10 Mo maximum.')
        set(true)
        const objectURL = URL.createObjectURL(file)
        try {
          if (file.type.startsWith('image/')) {
            const img = new Image()
            img.src = objectURL
            await img.decode()
            if (img.naturalWidth * img.naturalHeight > 40000000) throw Error()
          } else {
            const media = document.createElement(
              file.type.startsWith('audio/') ? 'audio' : 'video',
            )
            await new Promise((resolve, reject) => {
              media.onloadedmetadata = () =>
                (voice || Number.isFinite(media.duration)) && media.duration > 0
                  ? resolve()
                  : reject()
              media.onerror = reject
              media.src = objectURL
            })
          }
        } catch {
          set(false)
          return error('Fichier illisible ou trop grand pour ce navigateur.')
        } finally {
          URL.revokeObjectURL(objectURL)
        }
        const reader = new FileReader()
        reader.onload = async () => {
          await post(path, {
            mime: file.type,
            data: reader.result.split(',')[1],
          })
          set(false)
        }
        reader.onerror = () => {
          error('Fichier illisible.')
          set(false)
        }
        reader.readAsDataURL(file)
      }}
    >
      {row.category === 'Quiz' ? (
        desk.questions.map(([q, a], i) => (
          <fieldset key={q}>
            <legend>{q}</legend>
            {a.map((option, n) => (
              <label key={n}>
                <input type="radio" required name={'q' + i} value={n} />{' '}
                {option}
              </label>
            ))}
          </fieldset>
        ))
      ) : (
        <>
          {row.category === 'Chant' && (
            <div className="jamSwitch">
              <button
                type="button"
                disabled={busy}
                aria-pressed={recording}
                onClick={() => mode(true)}
              >
                Ma voix
              </button>
              <button
                type="button"
                disabled={busy}
                aria-pressed={!recording}
                onClick={() => {
                  mode(false)
                  change(null)
                }}
              >
                Importer un fichier
              </button>
            </div>
          )}
          {recording ? (
            <Voice change={change} locked={busy} />
          ) : (
            <label>
              Création originale • 10 Mo max. •{' '}
              {row.category === 'Chant'
                ? 'MP3, WAV, MP4, WebM ou Ogg'
                : cats.find((c) => c[0] === row.category)[3]}
              <input
                name="file"
                type="file"
                required
                accept={desk.types[row.category].join(',')}
              />
            </label>
          )}
        </>
      )}
      <p>
        La création ou le score et ton nom de scène seront publics. Retire toute
        donnée privée, y compris les métadonnées.
      </p>
      <button disabled={busy || (recording && !voice)}>
        {busy ? 'Dépôt…' : 'Publier ma participation'}
      </button>
    </form>
  )
}
function VoteCount({ row }) {
  return (
    <div className="jamCount">
      <b>{row.total} votes au total</b>
      <span>
        {row.free} gratuits + {row.paid} payants
      </span>
    </div>
  )
}
function Boost({ row, post }) {
  const [count, change] = useState(1)
  return (
    <details>
      <summary>Booster les votes</summary>
      <p>
        100 F CFA pour 4 votes payants. Le compteur augmente uniquement après
        vérification manuelle.
      </p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault()
          post('/' + row.id + '/boost', { packs: Number(count) })
        }}
      >
        <label>
          Nombre de lots
          <input
            value={count}
            min="1"
            max="100"
            step="1"
            required
            type="number"
            onChange={(ev) => change(ev.target.value)}
          />
        </label>
        <button
          disabled={
            !Number.isInteger(Number(count)) || count < 1 || count > 100
          }
        >
          Demander +{count * 4} votes · {count * 100} F CFA
        </button>
      </form>
    </details>
  )
}
function Orders({ desk, post, admin }) {
  const orders = desk.boosts?.filter((b) => admin || b.mine)
  if (!orders?.length) return null
  return (
    <>
      <h3>Boosts</h3>
      <div className="jamGrid">
        {orders.map((b) => (
          <article key={b.id}>
            <small>{b.reference}</small>
            <h3>
              {b.alias} · {b.category}
            </h3>
            <p>
              {b.amount} F CFA · +{b.credits} votes
            </p>
            <b>
              {b.paidAt
                ? 'Crédité après validation'
                : 'En attente de validation'}
            </b>
            {b.mine && !b.paidAt && <Proof row={b} contact={desk.contact} />}
            {admin && !b.paidAt && !b.mine && (
              <Manage row={{ ...b, boost: true }} post={post} />
            )}
          </article>
        ))}
      </div>
    </>
  )
}
function Proof({ row, contact }) {
  const msg = encodeURIComponent(
    'Bonjour OtakuPulse, justificatif pour ' +
      row.reference +
      ' • ' +
      row.category +
      ' • ' +
      row.amount +
      ' F CFA.',
  )
  return (
    <details>
      <summary>Justificatif privé</summary>
      <p>
        {contact.instructions || 'Coordonnées de règlement à confirmer.'}{' '}
        {demo
          ? 'Simulation uniquement. Ne paie rien et n’envoie aucun message.'
          : 'Après le dépôt, joins toi-même la capture en privé par WhatsApp ou courriel. Ne la publie jamais dans la galerie.'}
      </p>
      {contact.whatsapp && (
        <a
          href={'https://wa.me/' + contact.whatsapp + '?text=' + msg}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp ↗
        </a>
      )}
      　
      {contact.email && (
        <a
          href={
            'mailto:' +
            contact.email +
            '?subject=' +
            row.reference +
            '&body=' +
            msg
          }
        >
          Courriel ↗
        </a>
      )}
    </details>
  )
}
function Manage({ row: r, post }) {
  const action = (op, data) => post('/' + r.id + '/' + op, data)
  if (r.mine) return null
  if (!r.paidAt)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          action(r.boost ? 'confirm-boost' : 'pay', {
            reference: data.get('ref'),
            amount: Number(data.get('amount')),
            checked: true,
          })
        }}
      >
        <input
          name="ref"
          placeholder="Référence de transaction unique"
          required
          pattern="[a-zA-Z0-9_\-]{4,100}"
        />
        <input
          name="amount"
          type="number"
          required
          placeholder="Montant reçu"
        />
        <label>
          <input type="checkbox" required /> Transaction vérifiée
        </label>
        <button>Valider le paiement</button>
      </form>
    )
  if (!r.mime && r.score == null) return null
  return r.state === 'hidden' ? (
    <button onClick={() => action('moderate', { approve: true })}>
      Rétablir
    </button>
  ) : (
    <>
      <button
        onClick={() => {
          const reason = prompt('Motif du retrait')
          if (reason) action('moderate', { approve: false, reason })
        }}
      >
        Masquer
      </button>
      {!r.place && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const place = Number(new FormData(e.currentTarget).get('rank'))
            if (
              confirm(
                'Confirmer l’attribution définitive de la place ' +
                  place +
                  ' en ' +
                  r.category +
                  ' ?',
              )
            )
              action('place', { place, confirm: true })
          }}
        >
          <input
            name="rank"
            placeholder="Rang dans la catégorie"
            type="number"
            min="1"
            required
          />
          <button>Attribuer la place</button>
        </form>
      )}
    </>
  )
}
export default function Contest() {
  const { user, login, logout } = useAuth()
  const [data, set] = useState(null),
    [desk, setDesk] = useState({}),
    [cat, choose] = useState('Chant'),
    [tab, go] = useState('Participer'),
    [group, setGroup] = useState(false),
    [msg, error] = useState('')
  useEffect(() => {
    const t = setTimeout(() => error(''), 4800)
    return () => clearTimeout(t)
  }, [msg])
  const [rev, reload] = useState(0)
  useEffect(() => {
    if (demo || !data?.settings) return
    const target = Date.parse(
      data.phase === 'waiting' ? data.settings.start : data.settings.deadline,
    )
    const delay = target - Date.now()
    if (delay < 0 || delay > 2147480000) return
    const timer = setTimeout(() => reload((n) => n + 1), delay + 1200)
    return () => clearTimeout(timer)
  }, [data?.phase])
  useEffect(() => {
    let live = true
    setDesk({})
    Promise.all([
      request('GET', base, null, false),
      user ? request('GET', base + '/desk') : {},
    ])
      .then(([d, w]) => {
        if (live) {
          set(d)
          setDesk({ ...w, types: d.types })
        }
      })
      .catch((e) => {
        if (live) error(e.message)
      })
    return () => {
      live = false
    }
  }, [user?.id, rev])
  async function post(path, body) {
    try {
      await request('POST', base + path, body)
      reload((v) => v + 1)
      error('Enregistré.')
      if (path.endsWith('/boost') || ['/join', '/enter'].includes(path))
        go('Mon espace')
    } catch (e) {
      error(e.message)
    }
  }
  const members = (desk.rows || []).filter((r) => r.mine)
  const entries = (data?.gallery || []).filter((r) => r.category === cat)
  const s = data?.settings,
    open = data?.phase === 'entries'
  const tabs = [
    'Participer',
    'Galerie',
    'Podiums',
    'Mon espace',
    ...(desk.settings ? ['Gestion'] : []),
  ]
  return (
    <>
      <main className="opJam jamPage">
        {msg && (
          <button className="jamMsg" role="status" onClick={() => error('')}>
            {msg} ×
          </button>
        )}
        {!s ? (
          <p>Chargement du concours…</p>
        ) : (
          <>
            <section className="jamHero">
              <div>
                <small>
                  <Star size={15} fill="currentColor" /> OTAKU
                  PULSE　/　CONCOURS 01
                </small>
                <h1>
                  À toi <em>la scène !</em>
                </h1>
                <p>
                  Quatre disciplines, quatre podiums. Fais vibrer la communauté
                  en solo ou en équipe.
                </p>
                <strong>
                  <Ticket size={22} />{' '}
                  <span>{period(s)} · Cameroun, toutes les régions</span>
                </strong>
              </div>
              <Badge />
            </section>
            <div className="jamDemo">
              {demo
                ? 'Aperçu local · 15 janvier 2027 · Aucun paiement réel'
                : data.phase === 'waiting'
                  ? 'Ouverture le 10 janvier à 00 h · Fin des votes le 30 janvier à 23 h 59, heure du Cameroun'
                  : open
                    ? 'Inscriptions et votes ouverts jusqu’au 30 janvier à 23 h 59, heure du Cameroun'
                    : 'Inscriptions et votes terminés'}
            </div>
            <div className="jamCats">
              {cats.map(([name, Icon, short, format, color]) => (
                <button
                  key={name}
                  style={{ '--tone': color }}
                  aria-pressed={cat === name}
                  onClick={() => choose(name)}
                >
                  <Icon size={27} />
                  <b>{name}</b>
                  <span>{short}</span>
                  <small>{format}</small>
                </button>
              ))}
            </div>
            <div className="jamTabs">
              {tabs.map((t) => (
                <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
                  {t}
                </button>
              ))}
            </div>
            {user ? (
              <div className="jamLogin">
                <b>{user.pseudo}</b>
                <button
                  onClick={async () => {
                    setDesk({})
                    go('Participer')
                    error('')
                    await logout()
                  }}
                >
                  Déconnexion
                </button>
                <button onClick={() => reload((v) => v + 1)}>Actualiser</button>
              </div>
            ) : (
              demo && (
                <div className="jamLogin">
                  <b>Essayer avec un compte fictif</b>
                  {['Yumi', 'Kaito', 'Mina', 'Staff'].map((n) => (
                    <button
                      key={n}
                      onClick={() =>
                        login(
                          n.toLowerCase() + '@example.com',
                          'DemoPulse27!',
                        ).catch((e) => error(e.message))
                      }
                    >
                      {n === 'Staff' ? 'Admin' : n}
                    </button>
                  ))}
                </div>
              )
            )}
            {tab === 'Participer' && (
              <div className="jamSplit">
                <article>
                  <small>INSCRIPTION　/　{cat.toUpperCase()}</small>
                  <h2>Avec qui joues-tu ?</h2>
                  <div className="jamModes">
                    {['Solo', 'Groupe · 2 ou plus'].map((v, i) => (
                      <button
                        key={v}
                        aria-pressed={group === !!i}
                        onClick={() => setGroup(!!i)}
                      >
                        {v}
                        <b>{i ? '1 000' : '500'} F CFA</b>
                        {i ? 'pour tout le groupe' : 'par participation'}
                      </button>
                    ))}
                  </div>
                  <p>
                    {group
                      ? 'Invite les autres membres par code avant validation. Chaque membre peut déposer la création commune.'
                      : 'Après validation manuelle du paiement, ton espace s’ouvre pour le dépôt.'}{' '}
                    {cat === 'Quiz'
                      ? '10 questions, 5 thèmes, 1 essai par participation. Le classement automatique est dans la galerie.'
                      : 'Publication directe après contrôle du fichier. Un vote gratuit par compte et par discipline. Boost facultatif de 4 votes pour 100 F CFA après validation.'}
                  </p>
                  {!open ? (
                    <b>
                      {data.phase === 'waiting'
                        ? 'Rendez-vous le 10 janvier 2027 pour participer.'
                        : 'Inscriptions fermées'}
                    </b>
                  ) : !user ? (
                    <button
                      onClick={() =>
                        window.dispatchEvent(new CustomEvent('op:login'))
                      }
                    >
                      Me connecter pour participer
                    </button>
                  ) : members.some((m) => m.category === cat) ? (
                    <button onClick={() => go('Mon espace')}>
                      Voir mon inscription
                    </button>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        post('/enter', {
                          category: cat,
                          groupMode: group,
                          alias: new FormData(e.currentTarget).get('alias'),
                        })
                      }}
                    >
                      <label>
                        Nom de scène public
                        <input
                          name="alias"
                          required
                          minLength={3}
                          maxLength={48}
                          placeholder="Ton pseudo ou ton équipe"
                        />
                      </label>
                      <button>S’inscrire en {cat} ↗</button>
                    </form>
                  )}
                  {user && open && (
                    <details>
                      <summary>Rejoindre une équipe</summary>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault()
                          post('/join', {
                            invite: new FormData(e.currentTarget)
                              .get('invite')
                              .trim(),
                          })
                        }}
                      >
                        <input
                          name="invite"
                          placeholder="Code privé de l’équipe"
                          required
                        />
                        <button>Rejoindre</button>
                      </form>
                    </details>
                  )}
                </article>
                <article className="jamPrizes">
                  <small>
                    <Trophy size={17} /> À GAGNER　/　{cat.toUpperCase()}
                  </small>
                  {[s.first, s.second, s.third].map((p, i) => (
                    <div key={i}>
                      <b>0{i + 1}</b>
                      {p}
                    </div>
                  ))}
                  <p>
                    <b>Top 3 · OWE illimité</b>
                    <br />
                    {s.bonus} uniquement, sans période glissante.
                  </p>
                  <p>Dès la 4e place · {s.extra}</p>
                </article>
              </div>
            )}
            {tab === 'Galerie' && cat === 'Quiz' && (
              <article>
                <h2>Classement du quiz</h2>
                <p>
                  Une bonne réponse vaut un point. À score égal, le rang est
                  partagé en attendant le règlement définitif. Aucun vote ni
                  boost.
                </p>
                {!entries.length && <p>Aucun score publié.</p>}
                {entries
                  .sort((a, b) => a.rank - b.rank)
                  .map((r) => (
                    <div className="jamRank" key={r.id}>
                      <b>#{r.rank}</b>
                      <span>{r.alias}</span>
                      <b>{r.score} / 10</b>
                    </div>
                  ))}
              </article>
            )}
            {tab === 'Galerie' && cat !== 'Quiz' && (
              <>
                <h2>Galerie · {cat}</h2>
                <p>
                  Un vote par compte et par discipline. Tu ne peux pas voter
                  pour ta propre participation.
                </p>
                {!entries.length && (
                  <article>La scène attend sa première participation.</article>
                )}
                <div className="jamGrid">
                  {entries.map((r) => (
                    <article key={r.id}>
                      <Media row={r} />
                      <h3>{r.alias}</h3>
                      <VoteCount row={r} />
                      <button
                        disabled={
                          !user ||
                          !data.canVote ||
                          members.some((m) => m.id === r.id) ||
                          desk.voted?.includes(cat) ||
                          !!r.place
                        }
                        onClick={() => post('/' + r.id + '/vote', {})}
                      >
                        <Heart size={16} />{' '}
                        {desk.voted?.includes(cat)
                          ? 'Vote enregistré'
                          : cat === 'Cosplay'
                            ? 'J’aime'
                            : 'Voter gratuitement'}
                      </button>
                      {user && data.canVote && !r.place && (
                        <Boost row={r} post={post} />
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
            {tab === 'Podiums' && (
              <div className="jamGrid">
                {cats.map(([c, I]) => (
                  <article key={c}>
                    <h2>
                      <I /> {c}
                    </h2>
                    {c === 'Quiz' && data.phase !== 'results' ? (
                      <>
                        <small>CLASSEMENT PROVISOIRE • LOTS À ATTRIBUER</small>
                        {data.gallery
                          .filter((r) => r.category === c && r.rank <= 3)
                          .sort((a, b) => a.rank - b.rank)
                          .map((r) => (
                            <div className="jamRank" key={r.id}>
                              <b>#{r.rank}</b>
                              <span>{r.alias}</span>
                              <b>{r.score} / 10</b>
                            </div>
                          ))}
                        <p>
                          {s.first} · {s.second} · {s.third}
                        </p>
                      </>
                    ) : (
                      [
                        1,
                        2,
                        3,
                        ...data.gallery
                          .filter((r) => r.category === c && r.place > 3)
                          .map((r) => r.place)
                          .sort((a, b) => a - b),
                      ].map((n) => {
                        const r = data.gallery.find(
                          (r) => r.category === c && r.place === n,
                        )
                        return (
                          <p key={n}>
                            <b>
                              #{n}　{r?.alias || 'À attribuer'}
                            </b>
                            <br />
                            {r?.award?.prize ||
                              [s.first, s.second, s.third][n - 1]}
                          </p>
                        )
                      })
                    )}
                  </article>
                ))}
              </div>
            )}
            {tab === 'Gestion' && desk.settings && (
              <Settings settings={desk.settings} post={post} />
            )}
            {['Gestion', 'Mon espace'].includes(tab) && (
              <>
                <h2>
                  {tab} · {user?.pseudo}
                </h2>
                <Orders desk={desk} post={post} admin={tab === 'Gestion'} />
                {!members.length && tab === 'Mon espace' && (
                  <p>Aucune inscription pour le moment.</p>
                )}
                <div className="jamGrid">
                  {(tab === 'Gestion' ? desk.rows || [] : members).map((r) => (
                    <article key={r.id}>
                      <small>
                        {r.category} · {r.reference}
                      </small>
                      <h3>
                        {r.alias} · {r.amount} F CFA
                      </h3>
                      <p>{r.members.join(' + ')}</p>
                      <b>
                        {
                          {
                            pending: 'Paiement à valider',
                            ready: 'Paiement validé · À toi de jouer',
                            approved: 'En galerie',
                            hidden: 'Masqué',
                          }[r.state]
                        }
                      </b>
                      {r.place && (
                        <p>
                          #{r.place} · {r.award.prize}
                          {r.award.owe ? ' · OWE illimité, ' + r.award.owe : ''}
                        </p>
                      )}
                      {tab === 'Gestion' && r.winnerContact && (
                        <p>Contact privé du responsable · {r.winnerContact}</p>
                      )}
                      {r.reason && <p>{r.reason}</p>}
                      {r.invite && (
                        <p>
                          Code privé à partager avec ton équipe{' '}
                          <code>{r.invite}</code>
                        </p>
                      )}
                      {r.mine && open && !r.paidAt && (
                        <Proof contact={desk.contact} row={r} />
                      )}
                      {r.mine && r.state === 'ready' && open && (
                        <Contribution
                          row={r}
                          desk={desk}
                          post={post}
                          error={error}
                        />
                      )}
                      <Media row={r} />
                      {r.score != null ? (
                        <p>Quiz · {r.score} / 10</p>
                      ) : (
                        r.mime && <VoteCount row={r} />
                      )}
                      {tab === 'Gestion' && <Manage row={r} post={post} />}
                    </article>
                  ))}
                </div>
              </>
            )}
            <article className="jamInfo">
              <h3>Bon à savoir</h3>OtakuPulse contacte les gagnants en privé,
              organise la remise des gains et livre les tee-shirts dans toutes
              les régions du Cameroun. Ne publie ni adresse ni justificatif dans
              la galerie.
              <p>
                {['rules', 'ties', 'sharing']
                  .map((k) => labels[k] + ' · ' + (s[k] || 'à confirmer'))
                  .join('　/　')}
                　/　Fin des votes · 30 janvier 2027 à 23 h 59, heure du
                Cameroun
              </p>
            </article>
          </>
        )}
      </main>
    </>
  )
}
