// Re-encode images without EXIF. Inspect actual container, streams and limits.
module.exports = async function validate(mime, bytes) {
  if (mime.startsWith('image/')) {
    const image = require('sharp')(bytes, {
      limitInputPixels: 24000000,
      failOn: 'warning',
    })
    const meta = await image.metadata()
    if (meta.format !== mime.split('/')[1] || meta.pages > 1) throw Error()
    const clean = await image
      .rotate()
      .resize({
        width: 3200,
        height: 3200,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .toBuffer()
    if (clean.length > 10485760) throw Error()
    return clean
  }
  const info = await require('mediainfo.js').default({ format: 'object' })
  try {
    const { media } = await info.analyzeData(bytes.length, (size, offset) =>
      bytes.subarray(offset, offset + size),
    )
    const [main, ...tracks] = media.track
    const video = tracks.filter((t) => t['@type'] === 'Video')
    const audio = tracks.filter((t) => t['@type'] === 'Audio')
    const formats = {
      'audio/wav': 'Wave',
      'audio/mpeg': 'MPEG Audio',
      'audio/mp4': 'MPEG-4',
      'audio/webm': 'WebM',
      'audio/ogg': 'Ogg',
      'video/mp4': 'MPEG-4',
    }
    if (
      main.Format !== formats[mime] ||
      main.IsTruncated === 'Yes' ||
      main.Cover === 'Yes' ||
      tracks.length !== audio.length + video.length ||
      audio.length > 1 ||
      video.length > 1
    )
      throw Error()
    if (mime === 'video/mp4') {
      if (
        video.length !== 1 ||
        !['AVC', 'HEVC', 'AV1'].includes(video[0].Format) ||
        !(video[0].Width * video[0].Height <= 8294400) ||
        !(main.Duration > 0 && main.Duration <= 180)
      )
        throw Error()
    } else if (
      video.length ||
      audio.length !== 1 ||
      !['AAC', 'Opus', 'PCM', 'MPEG Audio', 'Vorbis'].includes(audio[0].Format)
    )
      throw Error()
    if (
      main.Duration > 600 ||
      main.Location ||
      main.Recorded_Location ||
      main.Performer_GPS
    )
      throw Error()
    return bytes
  } finally {
    info.close()
  }
}
