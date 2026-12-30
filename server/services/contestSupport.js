const { DataTypes: T, Op } = require('sequelize')
const { sequelize: db, User } = require('../models')
const version = '2027.01-v1'
const Accept = db.define(
  'ContestAcceptance',
  {
    userId: T.UUID,
    subject: T.UUID,
    version: T.STRING(40),
    kind: T.STRING(12),
  },
  { indexes: [{ unique: true, fields: ['userId', 'subject', 'version'] }] },
)
const Review = db.define('ContestReview', {
  subject: { type: T.UUID, primaryKey: true },
  status: T.STRING(16),
  reason: T.STRING,
  actor: T.UUID,
})
const Log = db.define(
  'ContestMetric',
  {
    userId: T.UUID,
    action: T.STRING(40),
    category: T.STRING(12),
    outcome: T.STRING(16),
    subject: T.UUID,
  },
  { indexes: [{ fields: ['createdAt'] }, { fields: ['userId'] }] },
)
const Visitor = db.define(
  'ContestDaily',
  {
    day: T.DATEONLY,
    category: T.STRING(12),
    action: T.STRING(40),
    hits: { type: T.INTEGER, defaultValue: 0 },
  },
  { indexes: [{ unique: true, fields: ['day', 'category', 'action'] }] },
)
const models = [Accept, Review, Log, Visitor]
const allowed = [
  'accueil',
  'galerie',
  'consulter',
  'publier',
  'reglement',
  'connexion',
  'solo',
  'groupe',
  'partager',
  'whatsapp',
  'courriel',
  'copier',
  'depot',
  'lecture',
  'abandon-formulaire',
  'erreur-fichier',
  'boost-ouvert',
  'espace',
  'categorie',
  'invitation',
]
function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(Error(message), { status })
}
const category = (c) =>
  ['Chant', 'Dessin', 'Quiz', 'Cosplay'].includes(c) ? c : 'Toutes'
async function record(userId, action, cat, outcome, subject, tx = {}) {
  if (!userId) return
  await Log.create(
    { userId, action, category: category(cat), outcome, subject },
    tx,
  )
}
const cutoff = () => new Date(Date.now() - 90 * 86400000)
async function cleanup() {
  await Log.destroy({ where: { createdAt: { [Op.lt]: cutoff() } } })
  await Visitor.destroy({
    where: { day: { [Op.lt]: cutoff().toISOString().slice(0, 10) } },
  })
}
function mount(router, staff, protect) {
  router.post(
    '/signal',
    (req, res, next) =>
      req.headers.authorization ? protect(req, res, next) : next(),
    async (req, res) => {
      try {
        const { action, category: c } = req.body || {}
        if (!allowed.includes(action)) return res.sendStatus(400)
        if (req.user)
          await record(
            req.user.id,
            action,
            c,
            [
              'publier',
              'galerie',
              'reglement',
              'espace',
              'consulter',
              'accueil',
            ].includes(action)
              ? 'vue'
              : action === 'abandon-formulaire'
                ? 'sortie'
                : 'clic',
          )
        else {
          const where = {
            day: new Date(Date.now() + 3600000).toISOString().slice(0, 10),
            category: category(c),
            action,
          }
          await Visitor.findOrCreate({ where })
          await Visitor.increment('hits', { where })
        }
        res.json({ ok: true })
      } catch {
        res.sendStatus(503)
      }
    },
  )
  router.get('/metrics', protect, staff, async (req, res) => {
    try {
      const from = Math.max(
        +cutoff(),
        Date.parse(req.query.from + 'T00:00:00+01:00') || 0,
      )
      const until =
        Date.parse(req.query.to + 'T23:59:59.999+01:00') || Date.now()
      const events = await Log.findAll({
        where: {
          createdAt: { [Op.between]: [new Date(from), new Date(until)] },
        },
        order: [['id', 'DESC']],
        limit: 5001,
      })
      const people = await User.findAll({
        attributes: ['id', 'pseudo'],
        where: { id: [...new Set(events.map((e) => e.userId))] },
      })
      const names = new Map(people.map((p) => [p.id, p.pseudo]))
      const day = (n) => new Date(n + 3600000).toISOString().slice(0, 10)
      const visitors = await Visitor.findAll({
        where: { day: { [Op.between]: [day(from), day(until)] } },
        attributes: ['day', 'action', 'category', 'hits'],
      })
      const links = await Accept.findAll({
        where: {
          subject: [...new Set(events.map((e) => e.subject).filter(Boolean))],
        },
        attributes: ['subject', 'kind'],
      })
      const formats = new Map(
        links
          .filter((x) => x.kind !== 'membre')
          .map((x) => [x.subject, x.kind]),
      )
      res.json({
        visitors,
        truncated: events.length > 5000,
        events: events.slice(0, 5000).map((e) => ({
          time: e.createdAt,
          format: formats.get(e.subject) || '',
          person: names.get(e.userId) || 'Compte indisponible',
          category: e.category,
          action: e.action,
          status: e.outcome,
          subject: e.subject,
        })),
      })
    } catch {
      res.sendStatus(500)
    }
  })
}
async function accept(u, subject, kind, b, cat, tx) {
  check(
    b.accepted === true && b.version === version,
    'Lis et accepte la version actuelle du règlement avant de continuer.',
    422,
  )
  await Accept.create({ userId: u.id, subject, kind, version }, tx)
  await record(u.id, 'acceptation ' + version, cat, 'validé', subject, tx)
}
async function verify(subject, users, tx) {
  const count = await Accept.count({
    ...tx,
    where: { subject, userId: users, version },
  })
  check(
    count === users.length && count > 0,
    'Chaque membre doit avoir accepté le règlement.',
    403,
  )
}
async function ranking(Entry, totals, cat, tx) {
  const rows = await Entry.findAll({
    ...tx,
    attributes: ['id', 'alias', 'score', 'place', 'award'],
    where: { category: cat, state: 'approved' },
  })
  const list = await Promise.all(
    rows.map(async (e) => ({
      ...e.toJSON(),
      ...(cat === 'Quiz'
        ? { total: e.score, free: 0 }
        : await totals(e.id, tx)),
    })),
  )
  list.sort((a, b) => b.total - a.total || b.free - a.free)
  return list.map((e) => {
    const tie = (r) => r.total === e.total && r.free === e.free
    const start = list.findIndex(tie) + 1
    return { ...e, start, end: start + list.filter(tie).length - 1 }
  })
}
module.exports = {
  version,
  models,
  mount,
  accept,
  verify,
  Review,
  Accept,
  ranking,
  record,
  cleanup,
}
