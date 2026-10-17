import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeAnswer, getEcho, readEchoProgress } from './labyrinth.js'
test('riddles accept accents, apostrophes and surrounding whitespace', () => {
 assert.equal(normalizeAnswer('  L’ÉCHO  '), 'l echo')
 assert.equal(normalizeAnswer('LE   MIROIR'), 'le miroir')
})
test('mirror passages stay deterministic and never bypass the sealed heart', () => {
 for (const n of [0, 1, 42, 4294967295]) {
  assert.deepEqual(getEcho(n), getEcho(n))
  assert.ok(['threshold','lanterns','stairs','biwa'].includes(getEcho(n).roomId))
 }
})
test('saved discoveries ignore duplicate and unknown puzzle identifiers', () => {
 globalThis.localStorage = {getItem: () => JSON.stringify({node:42,steps:-1,solved:['mirror','mirror','fake']})}
 assert.deepEqual(readEchoProgress(), {node:42,steps:0,solved:['mirror']})
 globalThis.localStorage = {getItem: () => '{broken'}
 assert.deepEqual(readEchoProgress(), {node:0,steps:0,solved:[]})
 delete globalThis.localStorage
})
