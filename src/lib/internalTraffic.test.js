import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import {
  INTERNAL_FLAG_KEY,
  INTERNAL_TRAFFIC_TYPE,
  flagChange,
  isInternalTraffic,
  markInternalTraffic,
} from './internalTraffic.js'

function fakeStorage(initial = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v) },
    removeItem: (k) => { delete data[k] },
  }
}

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
// The inline Google tag script, as shipped.
const snippet = html.match(/<script>\s*window\.dataLayer[\s\S]*?<\/script>/)[0]
  .replace(/^<script>/, '')
  .replace(/<\/script>$/, '')

// Runs the shipped snippet for one page load and returns the config call.
function load(search, storage) {
  const context = { window: {}, location: { search }, localStorage: storage, URLSearchParams, Date }
  context.window = context
  vm.runInNewContext(snippet, context)
  const config = Array.from(context.dataLayer).map((a) => Array.from(a)).find((a) => a[0] === 'config')
  return config
}

test('?internal=1 sets, ?internal=0 clears, anything else leaves the flag alone', () => {
  assert.equal(flagChange('?internal=1'), 'set')
  assert.equal(flagChange('?utm_source=gbp&internal=0'), 'clear')
  assert.equal(flagChange('?internal=yes'), null)
  assert.equal(flagChange(''), null)
})

test('a visitor who was never flagged sends no traffic_type', () => {
  const config = load('', fakeStorage())
  assert.equal(config[1], 'G-6JXHH4ND1Z')
  assert.deepEqual({ ...config[2] }, {})
})

test('one visit with ?internal=1 flags the device for later visits', () => {
  const storage = fakeStorage()
  assert.equal(load('?internal=1', storage)[2].traffic_type, INTERNAL_TRAFFIC_TYPE)
  assert.equal(storage.data[INTERNAL_FLAG_KEY], '1')
  assert.equal(load('', storage)[2].traffic_type, INTERNAL_TRAFFIC_TYPE)
  assert.equal(isInternalTraffic(storage), true)
})

test('?internal=0 removes the flag in the same page load', () => {
  const storage = fakeStorage({ [INTERNAL_FLAG_KEY]: '1' })
  assert.deepEqual({ ...load('?internal=0', storage)[2] }, {})
  assert.equal(isInternalTraffic(storage), false)
})

test('blocked storage never breaks the tag: the visit counts as a normal one', () => {
  const blocked = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') },
    removeItem() { throw new Error('blocked') },
  }
  assert.deepEqual({ ...load('?internal=1', blocked)[2] }, {})
  assert.equal(isInternalTraffic(blocked), false)
})

test('admin sign-in flags the device and marks the current page load', () => {
  const storage = fakeStorage()
  const calls = []
  markInternalTraffic(storage, (...args) => calls.push(args))
  assert.equal(storage.data[INTERNAL_FLAG_KEY], '1')
  assert.deepEqual(calls, [['set', { traffic_type: INTERNAL_TRAFFIC_TYPE }]])
})

test('index.html uses the same key and value as this module', () => {
  assert.ok(snippet.includes(`'${INTERNAL_FLAG_KEY}'`))
  assert.ok(snippet.includes(`traffic_type: '${INTERNAL_TRAFFIC_TYPE}'`))
})
