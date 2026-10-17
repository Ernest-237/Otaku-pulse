const { test } = require('node:test')
const assert = require('node:assert/strict')
const { youtubeId, safeVideo, normalizeAnimeThemes, validateThemes } = require('./soundtrackProvider')
test('soundtracks accept real YouTube video URLs and reject hostile or search URLs as playable', () => {
  assert.equal(youtubeId('https://www.youtube.com/watch?v=abcdefghijk'), 'abcdefghijk')
  assert.equal(youtubeId('https://youtu.be/abcdefghijk'), 'abcdefghijk')
  for(const u of ['javascript:alert(1)','https://youtube.com.evil.test/watch?v=abcdefghijk','https://www.youtube.com/results?search_query=opening']) assert.equal(youtubeId(u),null)
  assert.equal(safeVideo('https://v.animethemes.moe/Example-OP1.webm'),'https://v.animethemes.moe/Example-OP1.webm')
  for(const u of ['https://evil.test/file.webm','https://v.animethemes.moe.evil.test/x.webm','http://v.animethemes.moe/x.webm']) assert.equal(safeVideo(u),null)
})
test('soundtrack import separates OP/ED and excludes spoiler and adult entries from playback', () => {
  const themes = normalizeAnimeThemes({anime:[{slug:'example',animethemes:[
    {id:1,type:'OP',sequence:1,song:{title:'Opening',artists:[{name:'Artist'}]},animethemeentries:[{spoiler:true,videos:[{link:'https://v.animethemes.moe/Spoiler.webm'}]},{spoiler:false,nsfw:false,videos:[{link:'https://v.animethemes.moe/Clean.webm'}]}]},
    {id:2,type:'ED',sequence:1,song:{title:'Ending'},animethemeentries:[{nsfw:true,videos:[{link:'https://v.animethemes.moe/Adult.webm'}]}]}
  ]}]},{id:'anime',titleF:'Example'})
  assert.equal(themes.length,2); assert.equal(themes[0].kind,'OP'); assert.equal(themes[1].kind,'ED')
  assert.equal(themes[0].videoUrl,'https://v.animethemes.moe/Clean.webm'); assert.equal(themes[1].videoUrl,null)
  assert.equal(themes[0].artist,'Artist')
  assert.throws(()=>normalizeAnimeThemes({},{}))
})
test('manual soundtracks validate source links and preserve hidden tracks', () => {
  const anime={id:'anime',titleF:'Example'}
  const [track]=validateThemes([{kind:'ED',title:'Ending',url:'https://youtu.be/abcdefghijk',hidden:true}],anime)
  assert.equal(track.videoId,'abcdefghijk'); assert.equal(track.hidden,true)
  assert.throws(()=>validateThemes([{kind:'OP',title:'x',url:'javascript:alert(1)'}],anime))
  assert.throws(()=>validateThemes([{kind:'OP',title:'x',videoUrl:'https://evil.test/video.webm'}],anime))
  assert.throws(()=>validateThemes([{kind:'OTHER',title:'x'}],anime))
})
