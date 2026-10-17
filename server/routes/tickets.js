const router = require('express').Router()
const models = require('../models')
const { protect, restrictTo } = require('../middleware/auth')
const { publicTicket, ensureTicketLink, checkInTicket } = require('../services/eventTickets')
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); res.set('Referrer-Policy', 'no-referrer'); next() })
router.get('/:token', async (req, res, next) => {
  try {
    if (!/^[a-f0-9]{64}$/.test(req.params.token)) return res.status(404).json({ error: 'Billet introuvable.' })
    const reg = await models.EventRegistration.findOne({ where: { ticketToken: req.params.token } })
    const event = reg && await models.Event.findByPk(reg.eventId)
    if (!reg || !event || event.status === 'draft') return res.status(404).json({ error: 'Billet introuvable.' })
    res.json({ ticket: publicTicket(reg, event) })
  } catch (error) { next(error) }
})
router.post('/:id/link', protect, async (req, res, next) => {
  try { res.json(await ensureTicketLink(models, req.params.id, req.user)) } catch (error) { next(error) }
})
router.post('/:id/check-in', protect, restrictTo('admin', 'superadmin'), async (req, res, next) => {
  try { res.json(await checkInTicket(models, req.params.id, req.user)) } catch (error) { next(error) }
})
module.exports = router
