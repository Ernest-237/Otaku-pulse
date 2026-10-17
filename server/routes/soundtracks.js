const router = require('express').Router()
const { Op } = require('sequelize')
const { Anime, sequelize } = require('../models')
const { protect, restrictTo } = require('../middleware/auth')
const { syncCommunity, getSyncState } = require('../services/communitySync')
const { validateThemes } = require('../services/soundtrackProvider')
const { pagination } = require('../utils/publication')
router.use(protect, restrictTo('admin', 'superadmin'))
router.get('/', async (req, res, next) => {
  try {
    const where = req.query.search ? { titleF: { [Op.iLike]: `%${String(req.query.search).slice(0,200)}%` } } : {}
    const { limit, offset } = pagination(req.query, 15)
    const { rows, count } = await Anime.findAndCountAll({ where, limit, offset, order:[['popularity','DESC'],['id','ASC']], attributes:['id','titleF','source','malId','isLocked','isActive','themes','themesLocked','themesHidden','themesSyncedAt','themesAttemptedAt','themesError'] })
    res.json({ animes:rows, total:count, sync:getSyncState(), enabled:process.env.ANIME_THEMES_ENABLED !== 'false', videoProviderEnabled:process.env.ANIMETHEMES_ENABLED !== 'false' })
  } catch(error) { next(error) }
})
router.post('/sync', (req, res) => {
  if (process.env.ANIME_THEMES_ENABLED === 'false') return res.status(409).json({ error:'Le bot est désactivé par ANIME_THEMES_ENABLED.' })
  syncCommunity().catch(error => console.error('Soundtracks:', error.message))
  res.status(202).json({ message:'Import lancé ou déjà en cours. Les résultats apparaîtront dans ce panneau.' })
})
router.patch('/:id', async (req, res, next) => {
  try {
    const anime = await sequelize.transaction(async transaction => {
      const a = await Anime.findByPk(req.params.id, { transaction, lock:transaction.LOCK.UPDATE })
      if (!a) throw Object.assign(new Error('Animé introuvable.'), {status:404})
      const changes = {}
      for (const key of ['themesHidden','themesLocked']) if (req.body[key] !== undefined) {
        if (typeof req.body[key] !== 'boolean') throw Object.assign(new Error('Valeur booléenne requise.'), {status:400})
        changes[key] = req.body[key]
      }
      if (req.body.themes !== undefined) { changes.themes=validateThemes(req.body.themes,a); changes.themesLocked=true }
      await a.update(changes, {transaction})
      return a
    })
    res.json({ message:'Catalogue enregistré.', anime:{id:anime.id,themes:anime.themes,themesLocked:anime.themesLocked,themesHidden:anime.themesHidden} })
  } catch(error) { next(error) }
})
module.exports=router
