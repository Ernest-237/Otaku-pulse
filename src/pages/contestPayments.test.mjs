import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pendingCount} from './contestPayments.mjs'

test('Only actionable payments, including resubmissions and one payment per support order', () => {
  const rejected = {review:{status:'rejeté'}}
  const paid = {paidAt:'2027-01-10'}
  assert.equal(pendingCount({settings:{},rows:[{},paid,rejected,{review:{status:'réexamen'}}],boosts:[paid,rejected,{packs:8}]}),3)
})
test('No payment differs from missing or unauthorized data', () => {
  assert.equal(pendingCount({settings:{},rows:[],boosts:[]}),0)
  assert.equal(pendingCount({rows:[],boosts:[]}),null)
  assert.equal(pendingCount(null),null)
})

import { paymentDelta } from './contestPayments.mjs'
test('Silent first load, repeated snapshot, payment removal and same-count replacement', () => {
  const first = paymentDelta(null,['a','b'])
  assert.deepEqual(first.added,[])
  assert.equal(paymentDelta(first.current,['b','a']).changed,false)
  assert.deepEqual(paymentDelta(first.current,['a']).added,[])
  assert.deepEqual(paymentDelta(first.current,['a','c']).added,['c'])
  assert.deepEqual(paymentDelta(first.current,['a','b:retry','c','c']).added,['b:retry','c'])
})
