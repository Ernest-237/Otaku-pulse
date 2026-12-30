export function pending(row) {
  return !row.paidAt && row.review?.status !== 'rejeté'
}

export function pendingCount(desk) {
  if (!desk?.settings || !Array.isArray(desk.rows) || !Array.isArray(desk.boosts)) return null
  return desk.rows.filter(pending).length + desk.boosts.filter(pending).length
}

export function paymentDelta(previous, items) {
  const current = new Set(items)
  const added = previous ? [...current].filter(id => !previous.has(id)) : []
  return { current, added, changed: !!previous && (added.length > 0 || previous.size !== current.size) }
}
