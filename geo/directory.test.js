import test from 'node:test'
import assert from 'node:assert/strict'
import { records, index, matches, categories } from '../directory.js'

test('regional directory contains mapped landmarks and hotels',()=>{
  for(const id of ['w640888427','w958867174','w431611519','n6337780361']){
    assert.ok(index[id],id)
    assert.ok(categories[index[id].kind])
  }
  assert.equal(new Set(records.map(p=>p.id)).size,records.length)
  assert.equal(index.w640888427.kind,'hotel')
})

test('regional searches support alternate spellings and Arabic',()=>{
  assert.ok(matches(index.w640888427,'hotel','','shuhada'))
  assert.ok(matches(index.w431611519,'','','taneem'))
  assert.ok(matches(index.w431611519,'','','التنعيم'))
})
