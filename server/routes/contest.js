const router = require('express').Router()
const { randomBytes } = require('node:crypto')
const { DataTypes: T } = require('sequelize')
const { sequelize: db, User } = require('../models')
const { protect, restrictTo } = require('../middleware/auth')
const staff = restrictTo('admin', 'superadmin')
const admin = (u) => ['admin', 'superadmin'].includes(u.role)
const code = () => randomBytes(12).toString('hex')
const config = db.define('ContestSettings', { data: T.JSON })
const Entry = db.define(
  'ContestEntry',
  {
    id: { type: T.UUID, defaultValue: T.UUIDV4, primaryKey: true },
    category: T.STRING(12),
    alias: T.STRING(48),
    owner: T.UUID,
    groupMode: T.BOOLEAN,
    reference: { type: T.STRING, unique: true },
    invite: { type: T.STRING, unique: true },
    amount: T.INTEGER,
    paidAt: T.DATE,
    paymentReference: { type: T.STRING(200), unique: true },
    paymentConfirmedBy: T.UUID,
    state: { type: T.STRING, defaultValue: 'pending' },
    score: T.INTEGER,
    mime: T.STRING,
    media: T.BLOB('long'),
    reason: T.STRING,
    moderatedBy: T.UUID,
    place: T.INTEGER,
    assignedBy: T.UUID,
    award: T.JSON,
  },
  {
    indexes: [
      { unique: true, fields: ['category', 'place'] },
      { unique: true, fields: ['category', 'alias'] },
    ],
  },
)
function relation(name) {
  const m = db.define(
    name,
    { category: T.STRING(12) },
    { indexes: [{ unique: true, fields: ['category', 'userId'] }] },
  )
  m.belongsTo(Entry, { foreignKey: 'entryId' })
  m.belongsTo(User, { foreignKey: 'userId' })
  return m
}
const Member = relation('ContestMember'),
  Vote = relation('ContestVote')
const company = require('../services/company')
const preview =
  process.env.NODE_ENV === 'development' &&
  process.env.CONTEST_PREVIEW === '1' &&
  db.getDatabaseName() === 'contest_local_v2'
const payment = {
  instructions:
    'MTN Mobile Money · ' +
    company.momoMtn +
    ' | Orange Money · ' +
    company.momoOrange,
  whatsapp: company.phone.replace(/\D/g, ''),
  email: company.email,
}
const defaults = {
  ...require('../services/contestWindow').dates,
  rules: '',
  ties: '',
  sharing: '',
  instructions: '',
  whatsapp: '237670633670',
  email: 'contact@otaku-pulse.com',
  first: '10 000 F CFA + tee-shirt OtakuPulse',
  second: '5 000 F CFA + tee-shirt OtakuPulse',
  third: 'Tee-shirt OtakuPulse',
  extra: 'Annonce gratuite sur OtakuPulse',
  bonus: 'Mois en vigueur',
}
const quiz = require('../services/contestQuiz')
const Attempt = db.define('ContestAttempt', {
  entryId: { type: T.UUID, primaryKey: true },
  items: T.JSON,
})
const Boost = db.define('ContestBoost', {
  id: { type: T.UUID, primaryKey: true, defaultValue: T.UUIDV4 },
  reference: { type: T.STRING, unique: true },
  packs: T.INTEGER,
  confirmed: { type: T.BOOLEAN, defaultValue: false },
  paymentReference: { type: T.STRING, unique: true },
  paymentConfirmedBy: T.UUID,
  paidAt: T.DATE,
})
Boost.belongsTo(Entry, { foreignKey: 'entryId' })
Boost.belongsTo(User, { foreignKey: 'userId' })
const types = {
  Chant: [
    'audio/mpeg',
    'audio/wav',
    'audio/webm',
    'audio/mp4',
    'audio/ogg',
    'video/mp4',
  ],
  Quiz: [],
  Dessin: ['image/png', 'image/jpeg'],
  Cosplay: ['image/png', 'image/jpeg', 'video/mp4'],
}
function check(ok, error = 'Action impossible.', status = 400) {
  if (!ok) throw Object.assign(new Error(error), { status })
}
const {
  phase,
  dates,
  livePhase,
  canVote,
} = require('../services/contestWindow')
const support = require('../services/contestSupport')
const { Review } = support
async function signed(e, tx) {
  const ids = (await Member.findAll({ ...tx, where: { entryId: e.id } })).map(
    (m) => m.userId,
  )
  await support.verify(e.id, ids, tx)
}
async function payable(id, tx) {
  check(
    (await Review.findByPk(id, tx))?.status !== 'rejeté',
    'Demande rejetée. Demande un réexamen.',
    409,
  )
}
function handle(fn) {
  return async (req, res) => {
    const action =
      req.method === 'POST' ? req.route.path.split('/').pop() : null
    let cat = req.body?.category
    try {
      const output = await db.transaction(async (transaction) => {
        const tx = { transaction }
        const settings = await config.findByPk(1, { ...tx, lock: true })
        const s = preview
          ? settings.data
          : { ...settings.data, ...dates, ...payment }
        const result = await fn({
          u: req.user,
          b: req.body || {},
          id: req.params.id,
          tx,
          s,
          settings,
          phase: preview
            ? phase(s, Date.parse(process.env.CONTEST_NOW) || Date.now())
            : livePhase(),
        })
        if (action) {
          const id = result?.id || req.params.id
          const boost = id && (await Boost.findByPk(id, tx))
          const subject =
            id &&
            (await Entry.findByPk(boost?.entryId || id, {
              ...tx,
              attributes: ['category', 'owner'],
            }))
          cat = subject?.category || cat
          await support.record(req.user.id, action, cat, 'succès', id, tx)
          const recipient = boost?.userId || subject?.owner
          if (
            recipient &&
            ['pay', 'confirm-boost', 'reject', 'moderate', 'place'].includes(
              action,
            )
          )
            await support.record(
              recipient,
              action,
              cat,
              action === 'reject' ? 'rejeté' : 'traité',
              id,
              tx,
            )
        }
        return result
      })
      // The transaction is committed before waiting administrators are notified.
      if (['enter','boost','pay','confirm-boost','reject','retry'].includes(action)) {
        paymentRevision = code()
        for (const wake of waitingAdmins) wake()
      }
      res.json(output || { ok: true })
    } catch (e) {
      if (action)
        await support.record(req.user.id, action, cat, 'erreur').catch(() => {})
      if (e.name === 'SequelizeUniqueConstraintError')
        return res
          .status(409)
          .json({ error: 'Déjà utilisé ou enregistré pour cette discipline.' })
      res
        .status(e.status || 500)
        .json({ error: e.status ? e.message : 'Concours indisponible.' })
    }
  }
}
router.use(async (req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  if (preview && req.socket.remoteAddress !== '127.0.0.1')
    return res.sendStatus(404)
  if (!preview) return next()
  try {
    await config.findOrCreate({
      where: { id: 1 },
      defaults: { data: defaults },
    })
    next()
  } catch {
    return res.sendStatus(503)
  }
})
support.mount(router, staff, protect)
if (!process.env.NODE_TEST_CONTEXT)
  setInterval(() => support.cleanup().catch(() => {}), 3600000).unref()
const visible = [
  'id',
  'category',
  'alias',
  'groupMode',
  'score',
  'mime',
  'place',
  'award',
]
const personal = [
  ...visible,
  'state',
  'reason',
  'reference',
  'amount',
  'paidAt',
  'owner',
]
router.get(
  '/',
  handle(async ({ tx, s, phase }) => {
    const { instructions, email, whatsapp, ...publicSettings } = s
    const gallery = await Entry.findAll({
      ...tx,
      where: { state: 'approved' },
      attributes: visible,
      order: [['createdAt', 'DESC']],
    })
    const leaderboard = gallery
      .filter((r) => r.category === 'Quiz')
      .sort((a, b) => b.score - a.score)
    return {
      ...(preview ? { preview: true } : {}),
      phase,
      version: support.version,
      canVote: canVote(phase),
      settings: publicSettings,
      types,
      gallery: await Promise.all(
        gallery.map(async (r) => ({
          ...r.toJSON(),
          ...(r.category === 'Quiz'
            ? { rank: 1 + leaderboard.findIndex((x) => x.score === r.score) }
            : await totals(r.id, tx)),
        })),
      ),
    }
  }),
)
router.get(
  '/:id/media',
  require('../middleware/auth').optionalAuth,
  async (req, res) => {
    try {
      const e = await Entry.findByPk(req.params.id)
      if (
        !e?.media ||
        (e.state !== 'approved' &&
          (!req.user ||
            req.user.isBanned ||
            (!admin(req.user) && !(await member(e, req.user, {})))))
      )
        return res.sendStatus(404)
      res
        .set({
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'",
          'Content-Type': e.mime,
        })
        .send(e.media)
    } catch {
      res.sendStatus(500)
    }
  },
)
router.use(protect)
let paymentRevision = code()
const waitingAdmins = new Set()
router.get('/pending-payments', staff, async (req, res, next) => {
  try {
    // Wait outside any transaction. The timeout also catches other Node workers.
    if (req.query.since === paymentRevision) {
      await new Promise(resolve => {
        function wake() {
          clearTimeout(timer)
          waitingAdmins.delete(wake)
          res.off('close', wake)
          resolve()
        }
        const timer = setTimeout(wake, 10000)
        waitingAdmins.add(wake)
        res.once('close', wake)
      })
    }
    if (res.destroyed) return
    const revision = paymentRevision
    const rows = await db.query(`
      SELECT p.id, r.updatedAt AS reviewed
      FROM (
        SELECT id FROM ContestEntries WHERE paidAt IS NULL
        UNION ALL SELECT id FROM ContestBoosts WHERE paidAt IS NULL
      ) AS p
      LEFT JOIN ContestReviews r ON r.subject = p.id
      WHERE r.status IS NULL OR r.status <> 'rejeté'
    `, { type: require('sequelize').QueryTypes.SELECT })
    res.json({ revision, items: rows.map(r => r.id + ':' + (r.reviewed ? +new Date(r.reviewed) : 0)) })
  } catch (err) { next(err) }
})
router.get(
  '/desk',
  handle(async ({ tx, u, s, phase }) => {
    const mine = await Member.findAll({ ...tx, where: { userId: u.id } })
    const ids = mine.map((m) => m.entryId)
    const entries = await Entry.findAll({
      ...tx,
      where: admin(u) ? {} : { id: ids },
      attributes: [
        ...personal,
        'invite',
        ...(admin(u)
          ? [
              'paymentReference',
              'paymentConfirmedBy',
              'moderatedBy',
              'assignedBy',
            ]
          : []),
      ],
    })
    const ranks = admin(u)
      ? (
          await Promise.all(
            Object.keys(types).map((c) =>
              support.ranking(Entry, totals, c, tx),
            ),
          )
        ).flat()
      : []
    const rows = await Promise.all(
      entries.map(async (e) => {
        const members = await Member.findAll({
          ...tx,
          where: { entryId: e.id },
          include: [{ model: User, attributes: ['pseudo'] }],
        })
        return {
          ...e.toJSON(),
          review:
            admin(u) || !e.paidAt
              ? await Review.findByPk(e.id, {
                  ...tx,
                  attributes: ['status', 'reason'],
                })
              : undefined,
          rankInfo: ranks.find((x) => x.id === e.id),
          accepted: admin(u)
            ? await support.Accept.findAll({
                ...tx,
                where: { subject: e.id },
                attributes: ['userId', 'version', 'createdAt'],
              })
            : undefined,
          winnerContact:
            admin(u) && e.place
              ? (await User.findByPk(e.owner, { ...tx, attributes: ['email'] }))
                  ?.email
              : undefined,
          invite: e.owner === u.id && !e.paidAt ? e.invite : null,
          mine: ids.includes(e.id),
          members: members.map((m) => m.User.pseudo),
          ...(e.category === 'Quiz' ? {} : await totals(e.id, tx)),
        }
      }),
    )
    const active = rows.find(
      (r) => r.mine && r.category === 'Quiz' && r.state === 'ready',
    )
    const attempt =
      active && phase === 'entries'
        ? await Attempt.findByPk(active.id, tx)
        : null
    const boosts = await Boost.findAll({
      ...tx,
      where: admin(u) ? {} : { userId: u.id },
      include: [{ model: Entry, attributes: ['category', 'alias'] }],
    })
    return {
      boosts: await Promise.all(
        boosts.map(async (v) => ({
          review: await Review.findByPk(v.id, {
            ...tx,
            attributes: ['status', 'reason'],
          }),
          id: v.id,
          entryId: v.entryId,
          reference: v.reference,
          category: v.ContestEntry.category,
          alias: v.ContestEntry.alias,
          amount: 100 * v.packs,
          credits: 4 * v.packs,
          paidAt: v.paidAt,
          mine: v.userId === u.id,
        })),
      ),
      rows,
      settings: admin(u) ? s : undefined,
      contact:
        ids.length || boosts.length
          ? {
              instructions: s.instructions,
              email: s.email,
              whatsapp: s.whatsapp,
            }
          : undefined,
      voted: (await Vote.findAll({ ...tx, where: { userId: u.id } })).map(
        (v) => v.category,
      ),
      questions: attempt ? quiz.present(attempt.items) : [],
    }
  }),
)
router.post(
  '/settings',
  staff,
  handle(async ({ settings, b, tx }) => {
    const data = {}
    for (const key of Object.keys(defaults)) {
      check(typeof b[key] === 'string' && b[key].length <= 500)
      data[key] = b[key].trim()
    }
    if (!preview) Object.assign(data, dates, payment)
    const { start, deadline, close, email, whatsapp } = data
    check(
      Date.parse(start) < Date.parse(deadline) &&
        (!close || Date.parse(deadline) <= Date.parse(close)),
      'Vérifie les trois dates et leur ordre.',
    )
    check(
      !email || /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]+$/i.test(email),
      'Courriel invalide.',
    )
    check(
      !whatsapp || /^2376\d{8}$/.test(whatsapp),
      'Format WhatsApp attendu 2376XXXXXXXX.',
    )
    check(
      ['first', 'second', 'third', 'extra'].every((k) => data[k]),
      'Complète les dotations.',
    )
    await settings.update({ data }, tx)
  }),
)
function open(p, expected = 'entries') {
  check(p === expected, 'Cette étape est fermée.', 403)
}
router.post(
  '/enter',
  handle(async ({ tx, u, b, phase }) => {
    open(phase)
    const { category, groupMode, alias } = b
    check(
      Object.hasOwn(types, category) &&
        typeof groupMode === 'boolean' &&
        typeof alias === 'string' &&
        alias.trim().length >= 3 &&
        alias.length <= 48,
      'Vérifie le nom et la catégorie.',
    )
    const e = await Entry.create(
      {
        owner: u.id,
        category,
        groupMode,
        alias: alias.trim(),
        amount: groupMode ? 1000 : 500,
        reference: 'OP-' + code().slice(0, 12).toUpperCase(),
        invite: groupMode ? code() : null,
      },
      tx,
    )
    await Member.create({ entryId: e.id, category, userId: u.id }, tx)
    await support.accept(
      u,
      e.id,
      groupMode ? 'groupe' : 'solo',
      b,
      category,
      tx,
    )
    return { id: e.id }
  }),
)
router.post(
  '/join',
  handle(async ({ tx, u, b, phase }) => {
    open(phase)
    check(typeof b.invite === 'string' && /^[a-f0-9]{24}$/.test(b.invite))
    const e = await Entry.findOne({
      ...tx,
      where: { invite: b.invite, state: 'pending' },
    })
    check(e, 'Invitation invalide ou équipe déjà validée.', 404)
    await Member.create(
      { entryId: e.id, category: e.category, userId: u.id },
      tx,
    )
    await support.accept(u, e.id, 'membre', b, e.category, tx)
    return { id: e.id }
  }),
)
async function entry(id, tx) {
  const e = await Entry.findByPk(id, {
    ...tx,
    attributes: { exclude: ['media'] },
  })
  check(e, 'Participation introuvable.', 404)
  return e
}
const member = (e, u, tx) =>
  Member.count({ ...tx, where: { entryId: e.id, userId: u.id } })

async function totals(id, tx) {
  const free = await Vote.count({ ...tx, where: { entryId: id } })
  const paid =
    4 *
    ((await Boost.sum('packs', {
      ...tx,
      where: { entryId: id, confirmed: true },
    })) || 0)
  return { free, paid, total: free + paid }
}
async function verifyPayment(b, amount, tx) {
  check(
    b.amount === amount &&
      b.checked === true &&
      typeof b.reference === 'string' &&
      /^[a-z0-9_-]{4,100}$/i.test(b.reference),
    'Vérifie la transaction et le montant.',
  )
  const where = { paymentReference: b.reference.toUpperCase() }
  check(
    !(await Entry.count({ ...tx, where })) &&
      !(await Boost.count({ ...tx, where })),
    'Transaction déjà attribuée.',
    409,
  )
}
router.post(
  '/:id/boost',
  handle(async ({ id, u, b, tx, phase }) => {
    check(canVote(phase), 'Votes fermés.', 403)
    const e = await entry(id, tx)
    check(
      e.category !== 'Quiz' && e.state === 'approved' && !e.place,
      'Boost indisponible.',
      403,
    )
    check(
      Number.isInteger(b.packs) && b.packs >= 1 && b.packs <= 100,
      'Choisis de 1 à 100 lots.',
    )
    check(
      !(await Boost.count({
        ...tx,
        where: { entryId: id, userId: u.id, confirmed: false },
      })),
      'Une demande est déjà en attente.',
      409,
    )
    const order = await Boost.create(
      {
        entryId: id,
        userId: u.id,
        packs: b.packs,
        reference: 'BOOST-' + code().slice(0, 12).toUpperCase(),
      },
      tx,
    )
    await support.accept(u, order.id, 'boost', b, e.category, tx)
    return { id: order.id }
  }),
)
for (const op of ['reject', 'retry']) {
  router.post(
    '/:id/' + op,
    ...(op === 'reject' ? [staff] : []),
    handle(async ({ id, u, b, tx, phase }) => {
      open(phase)
      const boost = await Boost.findByPk(id, tx)
      const e = await entry(boost?.entryId || id, tx)
      const owner = boost?.userId || e.owner
      check(!(boost || e).paidAt, 'Déjà réglé.', 409)
      const old = await Review.findByPk(id, tx)
      if (op === 'reject') {
        check(
          owner !== u.id &&
            !(await member(e, u, tx)) &&
            old?.status !== 'rejeté',
          'Action interdite.',
          403,
        )
        check(
          [
            'Montant incorrect',
            'Transaction introuvable',
            'Référence déjà utilisée',
            'Justificatif illisible',
          ].includes(b.reason),
        )
      } else
        check(
          owner === u.id && old?.status === 'rejeté',
          'Action interdite.',
          403,
        )
      await Review.upsert(
        {
          subject: id,
          status: op === 'reject' ? 'rejeté' : 'réexamen',
          reason: op === 'reject' ? b.reason : null,
          actor: u.id,
        },
        tx,
      )
    }),
  )
}
router.post(
  '/:id/confirm-boost',
  staff,
  handle(async ({ id, u, b, tx, phase }) => {
    check(canVote(phase), 'Votes fermés.', 403)
    const boost = await Boost.findByPk(id, { ...tx, lock: true })
    check(boost && !boost.confirmed, 'Demande indisponible.', 409)
    const e = await entry(boost.entryId, tx)
    check(
      boost.userId !== u.id &&
        !(await member(e, u, tx)) &&
        e.category !== 'Quiz' &&
        e.state === 'approved' &&
        !e.place,
      'Validation interdite.',
      403,
    )
    await payable(id, tx)
    await support.verify(id, [boost.userId], tx)
    await verifyPayment(b, 100 * boost.packs, tx)
    if (!preview) open(livePhase())
    await boost.update(
      {
        confirmed: true,
        paidAt: new Date(),
        paymentConfirmedBy: u.id,
        paymentReference: b.reference.toUpperCase(),
      },
      tx,
    )
  }),
)
router.post(
  '/:id/pay',
  staff,
  handle(async ({ id, b, u, tx, phase }) => {
    open(phase)
    const e = await entry(id, tx)
    check(!(await member(e, u, tx)), 'Validation personnelle interdite.', 403)
    check(e.state === 'pending')
    await payable(id, tx)
    await signed(e, tx)
    await verifyPayment(b, e.amount, tx)
    if (e.category === 'Quiz')
      await Attempt.create({ entryId: id, items: quiz.draw() }, tx)
    check(
      !e.groupMode ||
        (await Member.count({ ...tx, where: { entryId: id } })) >= 2,
      'Il faut au moins deux membres.',
    )
    await e.update(
      {
        state: 'ready',
        paidAt: new Date(),
        paymentReference: b.reference.toUpperCase(),
        paymentConfirmedBy: u.id,
      },
      tx,
    )
  }),
)
function signature(m, d) {
  const hex = d.subarray(0, 8).toString('hex')
  return (
    d.length > 32 &&
    {
      'image/jpeg':
        hex.startsWith('ffd8ff') && d.readUInt16BE(d.length - 2) === 0xffd9,
      'image/png':
        hex === '89504e470d0a1a0a' && d.subarray(-8, -4).toString() === 'IEND',
      'audio/webm':
        hex.startsWith('1a45dfa3') && d.includes(Buffer.from('A_OPUS')),
      'audio/ogg':
        d.subarray(0, 4).toString() === 'OggS' &&
        d.includes(Buffer.from('OpusHead')),
      'audio/mp4':
        d.subarray(4, 8).toString() === 'ftyp' &&
        d.includes(Buffer.from('soun')) &&
        !d.includes(Buffer.from('vide')),
      'video/mp4':
        d.subarray(4, 8).toString() === 'ftyp' &&
        d.includes(Buffer.from('vide')),
      'audio/wav':
        d.subarray(0, 4).toString() === 'RIFF' &&
        d.subarray(8, 12).toString() === 'WAVE',
      'audio/mpeg':
        d.subarray(0, 3).toString() === 'ID3' ||
        (d[0] === 255 && (d[1] & 224) === 224),
    }[m]
  )
}
router.post(
  '/:id/submit',
  handle(async ({ id, u, tx, b, phase }) => {
    open(phase)
    const e = await entry(id, tx)
    check(
      (await member(e, u, tx)) && e.state === 'ready',
      'Dépôt interdit ou déjà effectué.',
      403,
    )
    await signed(e, tx)
    if (e.category === 'Quiz') {
      const a = b.answers
      const { items } = await Attempt.findByPk(id, tx)
      check(
        e.score === null &&
          Array.isArray(a) &&
          a.length === items.length &&
          a.every((i) => Number.isInteger(i) && i >= 0 && i < 3),
        'Réponds à toutes les questions.',
      )
      await e.update(
        {
          score: quiz.score(items, a),
          state: 'approved',
        },
        tx,
      )
    } else {
      check(
        types[e.category].includes(b.mime) &&
          typeof b.data === 'string' &&
          b.data.length <= 14e6,
        'Format ou taille invalide.',
      )
      let media = Buffer.from(b.data, 'base64')
      check(media.toString('base64') === b.data, 'Encodage invalide.')
      check(
        media.length <= 10 * 1024 ** 2 && signature(b.mime, media),
        'Fichier invalide.',
      )
      try {
        media = await require('../services/contestMedia')(b.mime, media)
      } catch {
        check(false, 'Média invalide, trop volumineux ou non pris en charge.')
      }
      if (!preview) open(livePhase())
      await e.update(
        { media, mime: b.mime, state: 'approved', reason: null },
        tx,
      )
    }
  }),
)
router.post(
  '/:id/moderate',
  staff,
  handle(async ({ id, u, b, tx, phase }) => {
    check(['entries', 'paused', 'voting', 'results'].includes(phase))
    const e = await entry(id, tx)
    check(
      !(await member(e, u, tx)) && ['approved', 'hidden'].includes(e.state),
      'Modération impossible.',
      403,
    )
    check(
      typeof b.approve === 'boolean' &&
        (b.approve ||
          (typeof b.reason === 'string' &&
            b.reason.trim() &&
            b.reason.length <= 250)),
      'Motif requis.',
    )
    await e.update(
      {
        state: b.approve ? 'approved' : 'hidden',
        reason: b.approve ? null : b.reason,
        moderatedBy: u.id,
      },
      tx,
    )
  }),
)
router.post(
  '/:id/vote',
  handle(async ({ id, u, tx, phase }) => {
    check(canVote(phase), 'Votes fermés.', 403)
    const e = await entry(id, tx)
    check(
      e.category !== 'Quiz' &&
        e.state === 'approved' &&
        !e.place &&
        !(await member(e, u, tx)),
      'Vote interdit.',
      403,
    )
    if (!preview) open(livePhase())
    await Vote.create({ entryId: id, category: e.category, userId: u.id }, tx)
  }),
)
router.post(
  '/:id/place',
  staff,
  handle(async ({ id, u, b, tx, phase, s }) => {
    check(
      phase === 'results' ||
        (preview &&
          phase === 'entries' &&
          process.env.CONTEST_SIMULATE_RESULTS === '1'),
      'Classement fermé.',
      403,
    )
    const e = await entry(id, tx)
    check(
      e.state === 'approved' &&
        !e.place &&
        !(await member(e, u, tx)) &&
        b.confirm === true,
      'Attribution impossible.',
      403,
    )
    const n = b.place
    const rank = (await support.ranking(Entry, totals, e.category, tx)).find(
      (r) => r.id === id,
    )
    check(
      n >= rank.start && n <= rank.end,
      'Rang incompatible avec les résultats.',
      409,
    )
    if (rank.start !== rank.end) {
      check(
        b.reviewed === true &&
          typeof b.decision === 'string' &&
          b.decision.trim().length >= 20 &&
          b.decision.length <= 250,
        'Documente le départage avant de valider.',
      )
      await Review.upsert(
        {
          subject: id,
          status: 'départage',
          actor: u.id,
          reason: b.decision.trim(),
        },
        tx,
      )
    }
    check(
      Number.isSafeInteger(n) &&
        n > 0 &&
        n <=
          (await Entry.count({
            ...tx,
            where: { category: e.category, state: 'approved' },
          })),
      'Rang impossible.',
    )
    await e.update(
      {
        place: n,
        assignedBy: u.id,
        award: {
          prize: [s.first, s.second, s.third][n - 1] || s.extra,
          owe: n <= 3 ? s.bonus : null,
        },
      },
      tx,
    )
  }),
)
router.install = async () => {
  for (const model of [
    config,
    Entry,
    Member,
    Vote,
    Attempt,
    Boost,
    ...support.models,
  ])
    await model.sync()
  await config.findOrCreate({ where: { id: 1 }, defaults: { data: defaults } })
}
module.exports = router
