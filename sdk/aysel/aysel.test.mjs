import test from 'node:test'
import assert from 'node:assert/strict'
import {speechTurn} from './speech.mjs'

test('speech ends after 13 quiet frames, preserving short margins',()=>{
  const turn=speechTurn()
  const sound=Int16Array.of(150)
  const silence=Int16Array.of(0)
  for(let i=0;i<9;i++)turn.push(silence)
  assert.deepEqual(turn.frames(),[])
  assert.equal(turn.push(sound).rms,150)
  turn.push(sound)
  for(let i=0;i<12;i++)assert.equal(turn.push(silence).done,false)
  assert.equal(turn.push(silence).done,true)
  assert.equal(turn.frames().length,4+2+5)
})

test('separate recorders keep independent audio and silence limits',()=>{
  const long=speechTurn(25)
  const silent=speechTurn()
  for(let i=0;i<2;i++)long.push(Int16Array.of(-200))
  for(let i=0;i<24;i++)assert.equal(long.push(Int16Array.of(0)).done,false)
  assert.equal(long.push(Int16Array.of(0)).done,true)
  for(let i=0;i<299;i++)assert.equal(silent.push(Int16Array.of(0)).done,false)
  assert.equal(silent.push(Int16Array.of(0)).done,true)
  assert.deepEqual(silent.frames(),[])
})

test('a hard limit never looks like the end of a sentence',()=>{
  const turn=speechTurn()
  for(let i=0;i<299;i++)assert.equal(turn.push(Int16Array.of(200)).done,false)
  assert.equal(turn.push(Int16Array.of(200)).limited,true)
})

test('long dictation keeps the same 1.3 second silence threshold',()=>{
  const turn=speechTurn()
  for(let i=0;i<120;i++)turn.push(Int16Array.of(200))
  for(let i=0;i<12;i++)assert.equal(turn.push(Int16Array.of(0)).done,false)
  const end=turn.push(Int16Array.of(0))
  assert.equal(end.done,true)
  assert.equal(end.limited,false)
})
