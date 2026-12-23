const { Op, where, fn, col } = require('sequelize')
const { Anime, QuizQuestion } = require('../models')
const { buildQuestions, normalizeThemes, officialIds, officialThemes } = require('./communityContent')
const { fetchAnimeThemes } = require('./soundtrackProvider')
let running = false
let lastRun = null
const getSyncState = () => ({ running, lastRun })

async function syncCommunity() {
  if (running) return { skipped: true }
  running = true
  const result = { questions: 0, themes: 0, errors: [] }
  try {
    const animes = await Anime.findAll({
      where: { isActive: true, status: ['airing', 'upcoming'] },
      attributes: { exclude: ['coverImageData'] },
      limit: 100,
      order: [['popularity', 'DESC']],
    })
    if (process.env.FANDOM_BOT_ENABLED !== 'false') {
      // Existing questions, including admin edits or disabled questions, are preserved.
      for (const question of buildQuestions(animes)) {
        const [, created] = await QuizQuestion.findOrCreate({
          where: { id: question.id },
          defaults: question,
        })
        if (created) result.questions++
      }
    }
    if (process.env.COMMUNITY_POSTS_ENABLED === 'true') {
      try {
        result.post = await require('./weeklyPost').publishWeekly(animes)
      } catch (error) {
        result.errors.push('Publication : ' + error.name)
      }
    }
    if (process.env.ANIME_THEMES_ENABLED !== 'false') {
      // Fill empty catalogues only, without delaying the next provider attempt.
      const selections = await Anime.findAll({
        where: { malId: officialIds, isActive: true, themesHidden: false },
        attributes: ['id','malId','titleF','source','isLocked','themesLocked','themesHidden','themes'],
      })
      for (const item of selections) {
        const themes = officialThemes(item)
        if (!themes.length || item.themes?.length) continue
        const [saved] = await Anime.update({ themes }, { where: {
          id: item.id, source: 'auto', isLocked: false, themesLocked: false,
          themesHidden: false, isActive: true, malId: item.malId,
          [Op.and]: where(fn('JSON_LENGTH', col('themes')), 0),
        } })
        result.themes += saved
      }
      const cutoff = new Date(Date.now() - 7 * 86400000)
      const pending = await Anime.findAll({
        where: {
          isActive: true,
          source: 'auto',
          isLocked: false,
          themesLocked: false,
          malId: { [Op.ne]: null },
          [Op.and]: [
            {
              [Op.or]: [
                { themesSyncedAt: null },
                { themesSyncedAt: { [Op.lt]: cutoff } },
              ],
            },
            {
              [Op.or]: [
                { themesAttemptedAt: null },
                {
                  themesAttemptedAt: {
                    [Op.lt]: new Date(Date.now() - 6 * 3600000),
                  },
                },
              ],
            },
          ],
        },
        attributes: { exclude: ['coverImageData'] },
        order: [
          ['themesAttemptedAt', 'ASC'],
          ['popularity', 'DESC'],
        ],
        limit: 20,
      })
      let failures = 0
      for (const anime of pending) {
        await Anime.update(
          { themesAttemptedAt: new Date() },
          { where: { id: anime.id, source: 'auto', isLocked: false, themesLocked: false } }
        )
        try {
          const [jikan, videos] = await Promise.allSettled([
            (async () => {
              const res = await fetch(
                `https://api.jikan.moe/v4/anime/${anime.malId}/themes`,
                { signal: AbortSignal.timeout(8000) }
              )
              if (!res.ok) throw new Error('Jikan ' + res.status)
              return normalizeThemes((await res.json()).data, anime)
            })(),
            process.env.ANIMETHEMES_ENABLED === 'false' ? [] : fetchAnimeThemes(anime),
          ])
          const errors = [jikan, videos].flatMap(r => r.status === 'rejected' ? [r.reason.message] : [])
          const enriched = videos.value || []
          let themes = [...enriched, ...(jikan.value || []).filter(t =>
            !enriched.some(e => e.kind === t.kind && e.sequence === t.sequence))]
          if (errors.length && !themes.length) throw new Error(errors.join(', '))
          let warning = errors.join(', ') || null
          if (warning) result.errors.push(anime.id + ': ' + warning)
          if (!themes.length) warning ||= 'Aucun générique disponible'
          if (warning && anime.themes?.length) themes = anime.themes
          // Conditional write also protects an admin lock taken during the request.
          await Anime.update(
            { themes, themesSyncedAt: warning ? anime.themesSyncedAt || null : new Date(), themesError: warning?.slice(0,500) || null },
            { where: { id: anime.id, source: 'auto', isLocked: false, themesLocked: false } }
          )
          if (themes.length && !warning) result.themes++
          failures = 0
          if (warning?.includes('429')) break
        } catch (error) {
          await Anime.update({ themesError: error.message.slice(0,500) }, { where: { id: anime.id, source:'auto', isLocked:false, themesLocked:false } })
          result.errors.push(`${anime.id}: ${error.message}`)
          // Preserve the last good catalogue; retry at the next scheduled run.
          if (/429/.test(error.message) || ++failures >= 3) break
        }
        await new Promise((resolve) => setTimeout(resolve, 1100))
      }
    }
    return result
  } finally {
    lastRun = { ...result, finishedAt: new Date().toISOString() }
    running = false
  }
}

module.exports = { syncCommunity, getSyncState }
