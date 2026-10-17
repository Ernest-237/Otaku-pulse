const { bad } = require('../utils/media')
function youtubeId(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return null
    let id
    if (url.hostname === 'youtu.be') id = url.pathname.slice(1)
    if (['youtube.com', 'www.youtube.com', 'www.youtube-nocookie.com'].includes(url.hostname)) id = url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:embed|shorts)\/([^/]+)$/.exec(url.pathname)?.[1]
    return /^[\w-]{11}$/.test(id || '') ? id : null
  } catch { return null }
}
function safeVideo(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && u.hostname === 'v.animethemes.moe' && !u.username && !u.password && !u.port && /^\/[\w.-]+\.webm$/.test(u.pathname) ? u.href : null } catch { return null }
}
function normalizeAnimeThemes(body, anime) {
  if (!Array.isArray(body?.anime)) throw new Error('Réponse AnimeThemes invalide')
  const rows = body.anime.flatMap(a => {
    if (!Array.isArray(a.animethemes) || !/^[a-z0-9_]+$/.test(a.slug || '')) return []
    return a.animethemes.flatMap(t => {
      const kind = t.type === 'OP' || t.slug?.startsWith('OP') ? 'OP' : t.type === 'ED' || t.slug?.startsWith('ED') ? 'ED' : null
      if (!kind || !Number.isInteger(t.id)) return []
      const sequence = Number(t.sequence) || Number(/\d+/.exec(t.slug || '')?.[0]) || 1
      const entry = (t.animethemeentries || []).find(e => !e.nsfw && !e.spoiler && e.videos?.some(v => safeVideo(v.link)))
      const video = entry?.videos.find(v => safeVideo(v.link))
      return [{ id: `${anime.id}-at-${t.id}`, kind, sequence, title: String(t.song?.title || `${kind} ${sequence}`).slice(0,350), artist: (t.song?.artists || []).map(a => a.name).filter(Boolean).join(', ').slice(0,200), animeTitle: anime.titleF, url: `https://animethemes.moe/anime/${a.slug}/${kind}${sequence}`, videoUrl: video ? safeVideo(video.link) : null, provider:'AnimeThemes', source:'https://animethemes.moe' }]
    })
  })
  return [...new Map(rows.map(t => [t.id, t])).values()].slice(0,40)
}
async function fetchAnimeThemes(anime) {
  const query = new URLSearchParams({ 'filter[has]':'resources', 'filter[site]':'MyAnimeList', 'filter[external_id]':String(anime.malId), include:'animethemes.song.artists,animethemes.animethemeentries.videos' })
  const response = await fetch(`https://api.animethemes.moe/anime?${query}`, { signal: AbortSignal.timeout(12000) })
  if (!response.ok) throw new Error(`AnimeThemes ${response.status}`)
  if (!response.headers.get('content-type')?.includes('json')) throw new Error('AnimeThemes indisponible : réponse non JSON du fournisseur')
  return normalizeAnimeThemes(await response.json(), anime)
}
function validateThemes(themes, anime) {
  if (!Array.isArray(themes) || themes.length > 40) throw bad('40 génériques maximum par animé.')
  return themes.map((t, i) => {
    if (!['OP','ED'].includes(t.kind) || typeof t.title !== 'string' || !t.title.trim() || t.title.length > 350) throw bad('Chaque générique doit avoir un titre et un type OP / ED.')
    const videoId = t.videoId || (t.url ? youtubeId(t.url) : null)
    if (videoId && !/^[\w-]{11}$/.test(videoId)) throw bad('Identifiant YouTube invalide.')
    const videoUrl = t.videoUrl ? safeVideo(t.videoUrl) : null
    if (t.videoUrl && !videoUrl) throw bad('Lien vidéo AnimeThemes invalide.')
    let url = t.url || `https://www.youtube.com/results?search_query=${encodeURIComponent(`${anime.titleF} ${t.title} official`)}`
    try { const u=new URL(url); if (u.protocol !== 'https:' || !['youtube.com','www.youtube.com','youtu.be','animethemes.moe','www.youtube-nocookie.com'].includes(u.hostname) || u.username || u.password || u.port) throw new Error() } catch { throw bad('Lien HTTPS YouTube ou AnimeThemes requis.') }
    return { id: `${anime.id}-manual-${i}`, kind:t.kind, title:t.title.trim(), animeTitle:anime.titleF, artist: String(t.artist || '').slice(0,200), url, videoId:videoId || null, videoUrl, hidden:!!t.hidden, provider:'Sélection Otaku Pulse' }
  })
}
module.exports = { youtubeId, safeVideo, normalizeAnimeThemes, fetchAnimeThemes, validateThemes }
