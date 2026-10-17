const { randomBytes } = require('node:crypto')
const { bad } = require('../utils/media')

function ticketState(reg, event) {
  if (reg.status === 'cancelled' || ['cancelled', 'draft'].includes(event?.status)) return 'cancelled'
  if (reg.checkedInAt) return 'used'
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
  if (event?.status === 'past' || (event?.date && event.date < today)) return 'expired'
  if (reg.status === 'waitlist' || reg.status === 'pending') return 'waitlist'
  if (reg.status !== 'confirmed' || reg.paymentStatus !== 'paid' || !reg.ticketIssuedAt) return 'unpaid'
  return 'valid'
}

// A bearer link exposes no email, telephone, account id or payment reference.
function publicTicket(reg, event) {
  return {
    state: ticketState(reg, event), ticketCode: reg.ticketCode, guests: reg.guests,
    amount: Number(reg.unitPrice ?? (event.isFree ? 0 : event.price)) * reg.guests,
    issuedAt: reg.ticketIssuedAt, checkedInAt: reg.checkedInAt,
    event: Object.fromEntries(['titleF', 'date', 'timeStart', 'venue', 'city', 'status', 'organizerName', 'organizerContact', 'paymentInstructions'].map(k => [k, event[k]])),
  }
}

async function ensureTicketLink(models, id, user) {
  return models.sequelize.transaction(async transaction => {
    const reg = await models.EventRegistration.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
    if (!reg) throw Object.assign(new Error('Billet introuvable.'), { status: 404 })
    if (reg.userId !== user.id && !['admin', 'superadmin'].includes(user.role)) throw Object.assign(new Error('Accès refusé.'), { status: 403 })
    if (!reg.ticketToken) await reg.update({ ticketToken: randomBytes(32).toString('hex') }, { transaction })
    return { path: `/billet/${reg.ticketToken}` }
  })
}

async function checkInTicket(models, id, user) {
  const entry = await models.EventRegistration.findByPk(id)
  if (!entry) throw Object.assign(new Error('Billet introuvable.'), { status: 404 })
  return models.sequelize.transaction(async transaction => {
    const event = await models.Event.findByPk(entry.eventId, { transaction, lock: transaction.LOCK.UPDATE })
    const reg = await models.EventRegistration.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
    if (!reg || !event) throw bad('Billet introuvable.')
    const state = ticketState(reg, event)
    if (state === 'used') throw bad('Ce billet a déjà été utilisé.')
    if (state !== 'valid') throw bad('Billet non actif : paiement ou réservation non confirmé.')
    const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
    if (event.date !== today || !['upcoming', 'ongoing'].includes(event.status)) throw bad('Le contrôle d’entrée est disponible uniquement le jour de l’événement.')
    await reg.update({ checkedInAt: new Date(), checkedInBy: user.id }, { transaction })
    return { message: `Entrée enregistrée pour ${reg.guests} personne(s).`, registration: reg }
  })
}
module.exports = { ticketState, publicTicket, ensureTicketLink, checkInTicket }
