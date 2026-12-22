import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Mesh, BoxGeometry, MeshStandardMaterial } from 'three'
import {
  FIRST_QUESTION_ID,
  FOURTH_QUESTION_ID,
  FIFTH_QUESTION_ID,
  THIRD_QUESTION_ID,
  getNextQuestionId,
  getQuestionAssetIds,
} from './question-asset-registry.js'
import { createQuestionAssetManager } from './question-asset-manager.js'
import { createFirstQuestionModels } from './first-question-models.js'

function createGltf(assetId) {
  const scene = new Group()
  scene.name = assetId
  scene.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()))
  return { scene }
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

test('question registry identifies the first and next questions', () => {
  assert.equal(getNextQuestionId(null), FIRST_QUESTION_ID)
  assert.equal(getNextQuestionId(FIRST_QUESTION_ID), 'question-2')
  assert.equal(getNextQuestionId('question-2'), THIRD_QUESTION_ID)
  assert.equal(getNextQuestionId(THIRD_QUESTION_ID), FOURTH_QUESTION_ID)
  assert.equal(getNextQuestionId(FOURTH_QUESTION_ID), FIFTH_QUESTION_ID)
  assert.equal(getNextQuestionId(FIFTH_QUESTION_ID), null)
  assert.deepEqual(getQuestionAssetIds(FIRST_QUESTION_ID), ['earth', 'beetle'])
  assert.deepEqual(getQuestionAssetIds('question-2'), [
    'atomium',
    'statue-of-liberty',
    'airplane',
  ])
  assert.deepEqual(getQuestionAssetIds(THIRD_QUESTION_ID), ['shower'])
  assert.deepEqual(getQuestionAssetIds(FOURTH_QUESTION_ID), [])
  assert.deepEqual(getQuestionAssetIds(FIFTH_QUESTION_ID), ['iphone'])
  assert.throws(() => getNextQuestionId('unregistered'), /not in the question order/)
})

test('procedural question-four forest has no external asset dependencies', async () => {
  const manager = createQuestionAssetManager()

  assert.equal(manager.preloadQuestionAssets(FOURTH_QUESTION_ID), null)
  const lease = await manager.acquireQuestionAssets(FOURTH_QUESTION_ID)
  assert.deepEqual(lease.assets, {})
  lease.release()
})

test('question-five preload is reused by acquisition without duplicate asset loads', async () => {
  let loadCalls = 0
  const manager = createQuestionAssetManager({
    async loadGLTF(descriptor) {
      loadCalls += 1
      assert.equal(descriptor.url, '/models/iphone.glb')
      return createGltf(descriptor.id)
    },
    cloneScene: (scene) => scene.clone(true),
  })

  const preload = manager.preloadQuestionAssets(FIFTH_QUESTION_ID)
  await preload.promise
  const lease = await manager.acquireQuestionAssets(FIFTH_QUESTION_ID)

  assert.deepEqual(Object.keys(lease.assets), ['iphone'])
  assert.equal(loadCalls, 1)
  lease.release()
})

test('question-three preload is reused by acquisition without duplicate asset loads', async () => {
  let loadCalls = 0
  const manager = createQuestionAssetManager({
    async loadGLTF(descriptor) {
      loadCalls += 1
      assert.equal(descriptor.url, '/models/shower.glb')
      return createGltf(descriptor.id)
    },
    cloneScene: (scene) => scene.clone(true),
  })

  const preload = manager.preloadQuestionAssets(THIRD_QUESTION_ID)
  await preload.promise
  const lease = await manager.acquireQuestionAssets(THIRD_QUESTION_ID)

  assert.deepEqual(Object.keys(lease.assets), ['shower'])
  assert.equal(loadCalls, 1)
  lease.release()
})

test('question-two preload is reused by acquisition without duplicate asset loads', async () => {
  const loadCalls = new Map()
  const manager = createQuestionAssetManager({
    async loadGLTF(descriptor) {
      loadCalls.set(descriptor.id, (loadCalls.get(descriptor.id) ?? 0) + 1)
      return createGltf(descriptor.id)
    },
    cloneScene: (scene) => scene.clone(true),
  })

  const preload = manager.preloadQuestionAssets('question-2')
  await preload.promise
  const lease = await manager.acquireQuestionAssets('question-2')

  assert.deepEqual(Object.keys(lease.assets), [
    'atomium',
    'statue-of-liberty',
    'airplane',
  ])
  assert.deepEqual([...loadCalls.entries()], [
    ['atomium', 1],
    ['statue-of-liberty', 1],
    ['airplane', 1],
  ])
  lease.release()
})

test('question-two preload failures can retry without reloading successful assets', async () => {
  const loadCalls = new Map()
  let failAirplaneOnce = true
  const manager = createQuestionAssetManager({
    async loadGLTF(descriptor) {
      loadCalls.set(descriptor.id, (loadCalls.get(descriptor.id) ?? 0) + 1)
      if (descriptor.id === 'airplane' && failAirplaneOnce) {
        failAirplaneOnce = false
        throw new Error('temporary airplane load failure')
      }
      return createGltf(descriptor.id)
    },
    cloneScene: (scene) => scene.clone(true),
  })

  await assert.rejects(
    manager.preloadQuestionAssets('question-2').promise,
    /temporary airplane load failure/,
  )
  const lease = await manager.acquireQuestionAssets('question-2')

  assert.equal(loadCalls.get('atomium'), 1)
  assert.equal(loadCalls.get('statue-of-liberty'), 1)
  assert.equal(loadCalls.get('airplane'), 2)
  lease.release()
})

test('preload and concurrent scenes share loads and retain templates until the final release', async () => {
  const loads = new Map()
  const disposed = []
  const manager = createQuestionAssetManager({
    loadGLTF(descriptor) {
      const pending = deferred()
      loads.set(descriptor.id, { ...pending, calls: (loads.get(descriptor.id)?.calls ?? 0) + 1 })
      return pending.promise
    },
    cloneScene: (scene) => scene.clone(true),
    disposeGLTF(gltf) {
      disposed.push(gltf.scene.name)
    },
  })

  const preload = manager.preloadQuestionAssets(FIRST_QUESTION_ID)
  const firstScenePromise = manager.acquireQuestionAssets(FIRST_QUESTION_ID)
  const secondScenePromise = manager.acquireQuestionAssets(FIRST_QUESTION_ID)
  await Promise.resolve()

  assert.equal(loads.get('earth').calls, 1)
  assert.equal(loads.get('beetle').calls, 1)

  const earth = createGltf('earth')
  const beetle = createGltf('beetle')
  loads.get('earth').resolve(earth)
  loads.get('beetle').resolve(beetle)
  await preload.promise

  const [firstScene, secondScene] = await Promise.all([
    firstScenePromise,
    secondScenePromise,
  ])
  const firstEarth = firstScene.assets.earth
  const templateEarth = earth.scene
  assert.notEqual(firstEarth, templateEarth)
  assert.equal(firstEarth.children[0].geometry, templateEarth.children[0].geometry)
  firstEarth.position.x = 4
  assert.equal(templateEarth.position.x, 0)

  firstScene.release()
  assert.deepEqual(disposed, [])
  secondScene.release()
  assert.deepEqual(disposed.sort(), ['beetle', 'earth'])
})

test('failed loads are evicted so a later acquire can retry', async () => {
  const calls = new Map()
  const disposed = []
  let failFirstEarthLoad = true
  const manager = createQuestionAssetManager({
    async loadGLTF(descriptor) {
      calls.set(descriptor.id, (calls.get(descriptor.id) ?? 0) + 1)
      if (descriptor.id === 'earth' && failFirstEarthLoad) {
        failFirstEarthLoad = false
        throw new Error('temporary load failure')
      }
      return createGltf(descriptor.id)
    },
    cloneScene: (scene) => scene.clone(true),
    disposeGLTF(gltf) {
      disposed.push(gltf.scene.name)
    },
  })

  const preload = manager.preloadQuestionAssets(FIRST_QUESTION_ID)
  await assert.rejects(preload.promise, /temporary load failure/)

  const lease = await manager.acquireQuestionAssets(FIRST_QUESTION_ID)
  assert.equal(calls.get('earth'), 2)
  assert.equal(calls.get('beetle'), 1)
  lease.release()
  assert.deepEqual(disposed.sort(), ['beetle', 'earth'])
})

test('preload pins retain cached assets after a scene releases its lease', async () => {
  const disposed = []
  const manager = createQuestionAssetManager({
    async loadGLTF(descriptor) {
      return createGltf(descriptor.id)
    },
    cloneScene: (scene) => scene.clone(true),
    disposeGLTF(gltf) {
      disposed.push(gltf.scene.name)
    },
  })

  const lease = await manager.acquireQuestionAssets(FIRST_QUESTION_ID)
  const preload = manager.preloadQuestionAssets(FIRST_QUESTION_ID)
  await preload.promise

  lease.release()
  assert.deepEqual(disposed, [])

  preload.release()
  assert.deepEqual(disposed.sort(), ['beetle', 'earth'])
})

test('an abandoned scene acquisition releases its lease but preserves a preload pin', async () => {
  const loads = new Map()
  const disposed = []
  const manager = createQuestionAssetManager({
    loadGLTF(descriptor) {
      const pending = deferred()
      loads.set(descriptor.id, pending)
      return pending.promise
    },
    cloneScene: (scene) => scene.clone(true),
    disposeGLTF(gltf) {
      disposed.push(gltf.scene.name)
    },
  })

  const preload = manager.preloadQuestionAssets(FIRST_QUESTION_ID)
  const controller = new AbortController()
  const acquisition = manager.acquireQuestionAssets(FIRST_QUESTION_ID, {
    signal: controller.signal,
  })
  await Promise.resolve()
  controller.abort()

  loads.get('earth').resolve(createGltf('earth'))
  loads.get('beetle').resolve(createGltf('beetle'))
  await assert.rejects(acquisition, { name: 'AbortError' })
  await preload.promise
  assert.deepEqual(disposed, [])

  preload.release()
  assert.deepEqual(disposed.sort(), ['beetle', 'earth'])
})

test('disposing the question scene frees its road but not shared GLTF resources', () => {
  const earthTemplate = createGltf('earth')
  const beetleTemplate = createGltf('beetle')
  const sharedResources = [
    earthTemplate.scene.children[0].geometry,
    earthTemplate.scene.children[0].material,
    beetleTemplate.scene.children[0].geometry,
    beetleTemplate.scene.children[0].material,
  ]
  let sharedDisposals = 0
  sharedResources.forEach((resource) => {
    resource.dispose = () => {
      sharedDisposals += 1
    }
  })

  const models = createFirstQuestionModels({
    earth: earthTemplate.scene.clone(true),
    beetle: beetleTemplate.scene.clone(true),
  }, {
    carAngularSpeed: 0.6,
    roadWidth: 0.5,
    globeFloatAmplitude: 0.12,
    globeFloatAngularSpeed: 1.2,
  })
  const roadGeometry = models.root.children[1].children[0].geometry
  let roadDisposals = 0
  roadGeometry.dispose = () => {
    roadDisposals += 1
  }

  models.dispose()

  assert.equal(roadDisposals, 1)
  assert.equal(sharedDisposals, 0)
  assert.equal(models.root.children.length, 0)
})
