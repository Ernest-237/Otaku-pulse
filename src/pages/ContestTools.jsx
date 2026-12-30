import { useState, useEffect } from 'react'
import { request, API_BASE } from '../api'
const base = '/api/contest'
export const path = (vue = 'galerie', cat = '', id = '') =>
  '/fandom?tab=concours&vue=' +
  vue +
  (cat ? '&categorie=' + encodeURIComponent(cat) : '') +
  (id ? '&creation=' + encodeURIComponent(id) : '')
export function track(action, category) {
  const token = localStorage.getItem('op_token')
  fetch(API_BASE + base + '/signal', {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify({ action, category }),
  }).catch(() => {})
}
export function Copy({ value, cat, share = false }) {
  const [done, set] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        track(share ? 'partager' : 'copier', cat)
        try {
          await navigator.clipboard.writeText(value)
          set(true)
          setTimeout(() => set(false), 2400)
        } catch {
          window.prompt('Copie ce texte', value)
        }
      }}
    >
      {done
        ? 'Copié ✓'
        : share
          ? 'Copier le lien public'
          : 'Copier les détails'}
    </button>
  )
}
export function Consent({ version }) {
  return (
    <label className="jamConsent">
      <input name="consent" type="checkbox" required /> J’ai lu et j’accepte le{' '}
      <a href={path('reglement')} target="_blank" rel="noreferrer">
        règlement {version} ↗
      </a>
      , y compris les modalités de classement et de partage.
    </label>
  )
}
export function Rules({ settings: s, version }) {
  return (
    <article className="jamRules">
      <small>RÈGLEMENT • {version}</small>
      <h2>Participer en toute confiance</h2>
      <h3>1. Qui peut participer ?</h3>
      <p>
        Toutes les régions du Cameroun. Du 10 janvier 2027 à 00 h au 30 janvier
        à 23 h 59 inclus, heure du Cameroun. Dès le 31 à minuit, inscriptions,
        dépôts, votes et soutiens payants sont fermés. Un compte OtakuPulse par
        personne et une seule inscription par discipline, en solo ou en équipe.
        Chaque membre doit accepter personnellement ce règlement. Rejoins ton
        équipe par code avant validation du paiement.
      </p>
      <h3>2. Frais et vérification</h3>
      <p>
        500 F CFA en solo ou 1 000 F CFA au total pour une équipe de deux ou
        plus. Un seul règlement par inscription. Utilise les coordonnées B2B
        affichées dans Mon espace après inscription. Envoie toi-même la preuve
        avec la référence, en privé par WhatsApp ou courriel. Un clic ouvre un
        brouillon. Seul le paiement vérifié manuellement active le dépôt ou
        crédite les votes. Prévois le temps de vérification avant la clôture,
        sans délai garanti. En cas de rejet, demande un réexamen avant tout
        nouveau paiement.
      </p>
      <h3>3. Création et visibilité</h3>
      <p>
        Chant en direct ou fichier audio ou MP4, dessin JPG ou PNG, cosplay
        photo ou courte vidéo MP4 (3 min maximum). 10 Mio par fichier, un dépôt
        par inscription. Publie uniquement des contenus dont tu détiens les
        droits et pour lesquels les personnes visibles ou audibles ont donné
        leur accord. Retire les données privées et métadonnées. Tu autorises
        OtakuPulse à présenter ta participation dans la galerie publique du
        concours. Après contrôle technique, ton nom de scène et ta création ou
        ton score sont visibles et partageables sans connexion. Pas de
        validation artistique préalable. Les contenus illicites, plagiés ou
        abusifs peuvent être masqués.
      </p>
      <h3>4. Votes et départage</h3>
      <p>
        Un vote gratuit par compte et par discipline créative, hors de sa propre
        équipe. Soutien facultatif de 4 votes par tranche de 100 F CFA, de 1 à 100
        lots par demande. Votes payants et gratuits sont distingués. Les faux
        comptes, robots, doubles paiements réutilisés et manipulations sont
        interdits. Signale une anomalie à l’équipe.
      </p>
      <p>
        <b>Modalités proposées pour cette édition</b> · Classement par total de
        votes valides. À égalité, priorité au nombre de soutiens gratuits
        distincts, puis décision documentée du jury selon l’originalité, la
        maîtrise et le respect du thème s’il en existe un. Aucun thème
        supplémentaire ni tirage au sort.
      </p>
      <p>
        Quiz sans votes ni soutiens payants. Un essai commun par inscription, dix
        questions mélangées, un point par bonne réponse. Ne diffuse pas les
        questions. En cas d’égalité, l’organisateur réunit manuellement les ex
        æquo concernés pour une manche avec les mêmes questions pour tous. Si
        l’égalité persiste, il motive sa décision. Les rangs affichés restent
        provisoires avant attribution.
      </p>
      <h3>5. Lots par inscription et par discipline</h3>
      <p>
        1er · {s.first}. 2e · {s.second}. 3e · {s.third}. Top 3 · forfait internet OWE
        illimité pour le mois en vigueur. Dès la 4e place · {s.extra}.
        OtakuPulse organise la remise en privé et livre les tee-shirts dans
        toutes les régions du Cameroun.
      </p>
      <p>
        <b>Partage proposé</b> · Somme répartie à parts égales entre membres
        confirmés, avec accord écrit sur tout reliquat avant remise. Un
        tee-shirt et un forfait internet OWE par équipe gagnante, attribués d’un commun
        accord. Une annonce par inscription éligible. Aucun versement
        automatique.
      </p>
      <h3>6. Données et recours</h3>
      <p>
        Nous conservons la version et la date de ton accord et les éléments
        nécessaires à l’inscription, au contrôle du paiement et à la remise des
        lots. Aucun justificatif dans la galerie. Les visites anonymes sont
        comptées par jour, sans identifiant. Les actions des comptes, erreurs et
        clics de contact sont suivis pendant 90 jours pour le suivi du concours,
        accessibles aux administrateurs. Aucun contenu de message ni preuve dans
        les statistiques. Contact et contestations ·{' '}
        <a href="mailto:contact@otaku-pulse.com">contact@otaku-pulse.com</a>.
      </p>
    </article>
  )
}
const actions = {
  enter: 'Inscription',
  join: 'Équipe rejointe',
  pay: 'Paiement',
  submit: 'Dépôt / quiz',
  vote: 'Vote du public',
  boost: 'Demande de soutien',
  'boost-ouvert': 'Ouverture du soutien',
  'confirm-boost': 'Soutien validé',
  reject: 'Rejet',
  retry: 'Réexamen',
  moderate: 'Modération',
  place: 'Attribution',
}
export function Metrics({ rev, focus, previewDay = '' }) {
  const [data, set] = useState(null),
    [from, start] = useState(previewDay),
    [to, end] = useState(previewDay),
    [cat, choose] = useState(''),
    [person, find] = useState(''),
    [status, select] = useState(''),
    [action, filter] = useState(''),
    [page, more] = useState(1)
  useEffect(() => {
    let active = true
    set(null)
    request('GET', base + '/metrics?from=' + from + '&to=' + to)
      .then((d) => {
        if (active) set(d)
      })
      .catch(() => {
        if (active) set({ error: true })
      })
    return () => {
      active = false
    }
  }, [from, to, rev])
  useEffect(() => more(1), [from, to, cat, person, status, action])
  const [mode, group] = useState('')
  const rows = (data?.events || []).filter(
    (e) =>
      (!mode || mode === e.format) &&
      (!cat || e.category === cat) &&
      (!status || e.status === status) &&
      (!action || e.action === action) &&
      e.person.toLowerCase().includes(person.toLowerCase()),
  )
  const visitors = (data?.visitors || []).filter(
    (v) =>
      !mode &&
      !status &&
      !person &&
      (!cat || v.category === cat) &&
      (!action || v.action === action),
  )
  function download() {
    const file = new Blob(
      [JSON.stringify({ from, to, events: rows, visitors }, null, 2)],
      { type: 'application/json' },
    )
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'fandom-suivi.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const tally = rows.reduce((o, e) => {
    const k = (actions[e.action] || e.action) + ' · ' + e.status
    o[k] = (o[k] || 0) + 1
    return o
  }, {})
  return (
    <article className="jamStats">
      <small>ADMINISTRATION • 90 DERNIERS JOURS</small>
      <h2>Parcours du concours</h2>
      <p>
        Les visiteurs sont agrégés. Les clics WhatsApp et courriel ne prouvent
        aucun envoi. Les sorties de formulaire sont des indices d’abandon.
        Mesures depuis l’activation uniquement.
      </p>
      <div className="jamGrid">
        <label>
          Du
          <input
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          Au
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
        <input
          aria-label="Rechercher un pseudo"
          placeholder="Pseudo du compte"
          value={person}
          onChange={(e) => find(e.target.value)}
        />
        {[
          [mode, group, 'Format', ['solo', 'groupe', 'boost']],
          [cat, choose, 'Disciplines', ['Chant', 'Quiz', 'Dessin', 'Cosplay']],
          [
            status,
            select,
            'Statuts',
            [
              'vue',
              'sortie',
              'clic',
              'succès',
              'validé',
              'erreur',
              'traité',
              'rejeté',
            ],
          ],
          [
            action,
            filter,
            'Actions',
            [
              ...new Set(
                [...(data?.events || []), ...(data?.visitors || [])].map(
                  (e) => e.action,
                ),
              ),
            ],
          ],
        ].map(([value, fn, label, list]) => (
          <select
            key={label}
            aria-label={label}
            value={value}
            onChange={(e) => fn(e.target.value)}
          >
            <option value="">{label}</option>
            {list.map((k) => (
              <option key={k} value={k}>
                {label==='Format' && k==='boost' ? 'Soutien payant' : (actions[k] || k)}
              </option>
            ))}
          </select>
        ))}
      </div>
      {!data ? (
        'Chargement…'
      ) : data.error ? (
        'Statistiques indisponibles.'
      ) : (
        <>
          <button onClick={download}>Exporter la sélection JSON</button>
          {data.truncated && (
            <p>
              5 000 dernières actions. Réduis la période pour consulter les
              autres.
            </p>
          )}
          <h3>
            {new Set(rows.map((r) => r.person)).size} comptes · {rows.length}{' '}
            actions · {visitors.reduce((n, v) => n + v.hits, 0)} interactions
            anonymes
          </h3>
          <div className="jamPills">
            {['Chant', 'Quiz', 'Dessin', 'Cosplay'].map((c) => (
              <span key={c}>
                {c} ·{' '}
                {
                  rows.filter(
                    (e) =>
                      e.category === c &&
                      e.action === 'enter' &&
                      e.status === 'succès',
                  ).length
                }{' '}
                inscriptions ·{' '}
                {
                  rows.filter(
                    (e) =>
                      e.category === c &&
                      e.action === 'submit' &&
                      e.status === 'succès',
                  ).length
                }{' '}
                dépôts
              </span>
            ))}
          </div>
          <div className="jamPills">
            {Object.entries(tally).map(([k, n]) => (
              <span key={k}>
                {k} <b>{n}</b>
              </span>
            ))}
          </div>
          <details>
            <summary>Activité anonyme par jour</summary>
            {visitors.map((v, i) => (
              <p key={i}>
                {v.day} · {v.category} · {v.action} × {v.hits}
              </p>
            ))}
          </details>
          <h3>Chronologie · heure du Cameroun</h3>
          {rows.slice(0, page * 20).map((r, i) => (
            <div className="jamLog" key={i}>
              <time>
                {new Date(r.time).toLocaleString('fr-FR', {
                  timeZone: 'Africa/Douala',
                })}
              </time>
              <button onClick={() => find(r.person)}>{r.person}</button>
              <span>
                {r.category} {r.format==='boost'?'Soutien payant':r.format} · {actions[r.action] || r.action} ·{' '}
                {r.status}
              </span>
              {r.subject && (
                <button onClick={() => focus(r.subject)}>Dossier ↗</button>
              )}
            </div>
          ))}
          {rows.length > page * 20 && (
            <button onClick={() => more(page + 1)}>Afficher la suite</button>
          )}
        </>
      )}
    </article>
  )
}
