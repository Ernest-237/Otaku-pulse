const dates = {
  start: '2027-01-10T00:00:00+01:00',
  deadline: '2027-01-31T00:00:00+01:00',
  close: '2027-01-31T00:00:00+01:00',
}
// Deadline is exclusive. Douala is UTC+1 year round.
function phase(s, now = Date.now()) {
  if (now < Date.parse(s.start)) return 'waiting'
  if (now < Date.parse(s.deadline)) return 'entries'
  if (!s.close) return 'paused'
  return now < Date.parse(s.close) ? 'voting' : 'results'
}
function livePhase() {
  return phase(dates, Date.now())
}
function canVote(p) {
  return p === 'entries' || p === 'voting'
}
module.exports = { phase, dates, livePhase, canVote }
