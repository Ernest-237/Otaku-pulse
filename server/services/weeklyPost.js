const { contentId } = require('./communityContent')

async function publishWeekly(animes, now = new Date()) {
  const fresh = animes.filter(a => a.source === 'auto' && a.status === 'airing' &&
    a.syncedAt && now - new Date(a.syncedAt) < 7 * 86400000).slice(0, 3)
  if (!fresh.length) return false
  const monday = new Date(now.getTime() + 3600000)
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7)
  const week = monday.toISOString().slice(0,10)
  const { Post } = require('../routes/blog').getBlogModels()
  const [,created] = await Post.findOrCreate({
    where: {id: contentId('weekly:'+week)},
    defaults: {
      title: 'Le rendez-vous anime du ' + monday.toLocaleDateString('fr-FR',{timeZone:'UTC',day:'numeric',month:'long'}),
      excerpt: 'Quelle série suis-tu en ce moment ?',
      content: 'En diffusion cette semaine selon AniList :\n\n' +
        fresh.map(a=>'• '+a.titleF+(a.studio?' — '+a.studio:'')).join('\n') +
        '\n\nQuel épisode conseillerais-tu à un autre nakama, sans spoiler ?',
      category:'blog', isPublished:true, publishedAt:now, emoji:'🎬'
    }
  })
  return created
}
module.exports = {publishWeekly}
