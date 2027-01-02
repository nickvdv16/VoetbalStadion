import assert from 'node:assert/strict'
import test from 'node:test'
import {
  COMMUNITY_AVERAGE_FIELDS,
  createCommunityAverageSync,
  createCommunityAveragesConnection,
  createCommunityRefreshHandler,
  loadPrimusClient,
  validateCommunityAveragesMessage,
} from './community-averages.js'

const averages = {
  carTripsAroundTheWorld: 24.5,
  oneWayFlightsBrusselsToNewYork: 180.2,
  hotShowers: 150000,
  trees: 7500,
  fullSmartphoneCharges: 12000000,
}

const results = Object.fromEntries(
  COMMUNITY_AVERAGE_FIELDS.map((field) => [
    field,
    { submittedValue: 1, averageValue: averages[field], correctValue: 2 },
  ]),
)

function communityMessage(values = averages) {
  return { type: 'community-averages', averages: values }
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function createDocumentHarness({ onAppend } = {}) {
  const state = {
    appendCount: 0,
    scripts: [],
    defaultView: {},
  }
  state.createElement = (tagName) => {
    assert.equal(tagName, 'script')
    const script = {
      remove() {
        script.removed = true
      },
    }
    state.scripts.push(script)
    return script
  }
  state.head = {
    appendChild(script) {
      state.appendCount += 1
      onAppend?.(script, state)
    },
  }
  return state
}

class FakePrimus {
  static instances = []

  constructor(url) {
    this.url = url
    this.listeners = new Map()
    this.destroyed = false
    FakePrimus.instances.push(this)
  }

  on(event, listener) {
    const eventListeners = this.listeners.get(event) ?? new Set()
    eventListeners.add(listener)
    this.listeners.set(event, eventListeners)
  }

  removeListener(event, listener) {
    this.listeners.get(event)?.delete(listener)
  }

  emit(event, value) {
    this.listeners.get(event)?.forEach((listener) => listener(value))
  }

  listenerCount(event) {
    return this.listeners.get(event)?.size ?? 0
  }

  destroy() {
    this.destroyed = true
    this.listeners.clear()
  }
}

test('validates complete non-negative community averages', () => {
  assert.deepEqual(validateCommunityAveragesMessage(communityMessage()), averages)
  assert.equal(validateCommunityAveragesMessage({ ...communityMessage(), type: 'other' }), null)
  assert.equal(validateCommunityAveragesMessage(communityMessage({
    ...averages,
    trees: Number.NaN,
  })), null)
  assert.equal(validateCommunityAveragesMessage(communityMessage({
    ...averages,
    trees: -1,
  })), null)
  assert.equal(validateCommunityAveragesMessage(communityMessage({
    carTripsAroundTheWorld: 24.5,
  })), null)
  assert.equal(validateCommunityAveragesMessage(communityMessage([])), null)
})

test('loads the generated Primus script once and exposes its client constructor', async () => {
  function Primus() {}
  const documentRef = createDocumentHarness({
    onAppend(script, document) {
      queueMicrotask(() => {
        document.defaultView.Primus = Primus
        script.onload()
      })
    },
  })
  const url = 'http://localhost:3000/primus/primus.js'

  const firstLoad = loadPrimusClient(url, { documentRef })
  const secondLoad = loadPrimusClient(url, { documentRef })

  assert.strictEqual(firstLoad, secondLoad)
  assert.equal(await firstLoad, Primus)
  assert.equal(documentRef.appendCount, 1)
  assert.equal(documentRef.scripts[0].src, url)
})

test('removes a failed script load from the cache so a later attempt can retry', async () => {
  const failedDocument = createDocumentHarness({
    onAppend(script) {
      script.onerror()
    },
  })
  const url = 'http://localhost:3000/primus/failed-client.js'

  await assert.rejects(loadPrimusClient(url, { documentRef: failedDocument }), /Unable to load/)
  assert.equal(failedDocument.scripts[0].removed, true)

  function Primus() {}
  const retryDocument = createDocumentHarness({
    onAppend(script, document) {
      document.defaultView.Primus = Primus
      script.onload()
    },
  })
  assert.equal(await loadPrimusClient(url, { documentRef: retryDocument }), Primus)
  assert.equal(retryDocument.appendCount, 1)
})

test('handles data and open events once and removes the connection on disposal', async () => {
  FakePrimus.instances = []
  const receivedAverages = []
  let openCount = 0
  const connection = createCommunityAveragesConnection({
    baseUrl: 'http://localhost:3000',
    loadClient: async (scriptUrl) => {
      assert.equal(scriptUrl, 'http://localhost:3000/primus/primus.js')
      return FakePrimus
    },
    onMessage(message) {
      receivedAverages.push(validateCommunityAveragesMessage(message))
    },
    onOpen() {
      openCount += 1
    },
  })
  const client = await connection.ready

  assert.equal(client.url, 'http://localhost:3000')
  assert.equal(client.listenerCount('data'), 1)
  assert.equal(client.listenerCount('open'), 1)
  assert.equal(client.listenerCount('error'), 1)
  client.emit('data', communityMessage())
  client.emit('data', { type: 'other' })
  client.emit('open')
  client.emit('open')
  assert.deepEqual(receivedAverages, [averages, null])
  assert.equal(openCount, 2)

  connection.dispose()
  assert.equal(client.destroyed, true)
  assert.equal(client.listenerCount('data'), 0)
  assert.equal(client.listenerCount('open'), 0)
  assert.equal(client.listenerCount('error'), 0)
})

test('does not construct a client when script loading finishes after disposal', async () => {
  FakePrimus.instances = []
  const script = deferred()
  const connection = createCommunityAveragesConnection({
    baseUrl: 'http://localhost:3000',
    loadClient: () => script.promise,
  })
  connection.dispose()
  script.resolve(FakePrimus)

  assert.equal(await connection.ready, undefined)
  assert.equal(FakePrimus.instances.length, 0)
})

test('applies every valid websocket average and rejects stale REST refreshes', async () => {
  const updates = []
  const errors = []
  const sync = createCommunityAverageSync({
    onUpdate: (value) => updates.push(value),
    onError: (error) => errors.push(error),
  })
  const rest = deferred()
  const refresh = sync.refresh(async () => rest.promise, 'submission-1')

  assert.equal(sync.applyMessage(communityMessage()), true)
  rest.resolve(results)

  assert.equal(await refresh, false)
  assert.deepEqual(updates, [averages])
  assert.deepEqual(errors, [])
})

test('refreshes on initial open, reconnect, and deferred submission ID availability', async () => {
  let submissionId = ''
  let fetchCount = 0
  const updates = []
  const sync = createCommunityAverageSync({
    onUpdate: (value) => updates.push(value),
  })
  const refreshHandler = createCommunityRefreshHandler({
    getSubmissionId: () => submissionId,
    async fetchResults(id) {
      assert.equal(id, 'submission-1')
      fetchCount += 1
      return results
    },
    sync,
  })

  assert.equal(await refreshHandler.onOpen(), false)
  assert.equal(fetchCount, 0)
  submissionId = 'submission-1'
  assert.equal(await refreshHandler.onSubmissionIdAvailable(submissionId), true)
  assert.equal(await refreshHandler.onOpen(), true)
  assert.equal(fetchCount, 2)
  assert.deepEqual(updates, [averages, averages])
})

test('refreshes from REST when no newer websocket update arrives and preserves values after disposal', async () => {
  const updates = []
  const sync = createCommunityAverageSync({
    onUpdate: (value) => updates.push(value),
  })
  assert.equal(await sync.refresh(async (id) => {
    assert.equal(id, 'submission-1')
    return results
  }, 'submission-1'), true)
  assert.deepEqual(updates, [averages])

  const pending = deferred()
  const refresh = sync.refresh(() => pending.promise, 'submission-1')
  sync.dispose()
  pending.resolve(results)

  assert.equal(await refresh, false)
  assert.deepEqual(updates, [averages])
  assert.equal(sync.applyMessage(communityMessage()), false)
})

test('uses only the most recently started REST refresh', async () => {
  const updates = []
  const sync = createCommunityAverageSync({
    onUpdate: (value) => updates.push(value),
  })
  const first = deferred()
  const second = deferred()
  const firstRefresh = sync.refresh(() => first.promise, 'submission-1')
  const secondRefresh = sync.refresh(() => second.promise, 'submission-1')

  second.resolve(results)
  assert.equal(await secondRefresh, true)
  first.resolve({
    ...results,
    fullSmartphoneCharges: { averageValue: 1 },
  })
  assert.equal(await firstRefresh, false)
  assert.deepEqual(updates, [averages])
})
