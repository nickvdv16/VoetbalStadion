import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { mountThirdQuestionScene } from './third-question-scene.js'

function createShowerAsset() {
  const shower = new THREE.Group()
  const material = new THREE.MeshStandardMaterial({ color: '#417ca0' })
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 0.2), material)
  pole.position.y = 2
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 2.5), material)
  head.position.y = 3.9
  const tray = new THREE.Mesh(new THREE.BoxGeometry(2, 0.15, 1.5), material)
  tray.position.y = 0.075
  shower.add(pole, head, tray)
  return shower
}

function createFrameScheduler() {
  let nextId = 0
  const callbacks = new Map()
  const cancelledIds = []

  return {
    callbacks,
    cancelledIds,
    requestAnimationFrame(callback) {
      const id = ++nextId
      callbacks.set(id, callback)
      return id
    },
    cancelAnimationFrame(id) {
      cancelledIds.push(id)
      callbacks.delete(id)
    },
    runNext(timestamp) {
      const [id, callback] = callbacks.entries().next().value
      callbacks.delete(id)
      callback(timestamp)
    },
  }
}

function getDropPosition(scene, index) {
  const droplets = scene.getObjectByName('shower-water-droplets')
  const matrix = new THREE.Matrix4()
  const position = new THREE.Vector3()
  droplets.getMatrixAt(index, matrix)
  matrix.decompose(position, new THREE.Quaternion(), new THREE.Vector3())
  return position
}

test('scene runs one delta-time loop and releases only its owned resources', () => {
  const shower = createShowerAsset()
  const sharedResources = []
  shower.traverse((object) => {
    if (object.isMesh) sharedResources.push(object.geometry, object.material)
  })
  let sharedDisposals = 0
  sharedResources.forEach((resource) => {
    resource.dispose = () => {
      sharedDisposals += 1
    }
  })

  const scheduler = createFrameScheduler()
  const state = {
    renderCount: 0,
    rendererDisposed: false,
    canvasRemoved: false,
    observerCallback: undefined,
    observerDisconnected: false,
    canvas: {
      style: {},
      remove() {
        state.canvasRemoved = true
      },
    },
  }
  const viewport = {
    appendChild() {},
    getBoundingClientRect() {
      return { width: 720, height: 480 }
    },
  }

  const dispose = mountThirdQuestionScene(viewport, { shower }, {
    createRenderer() {
      return {
        domElement: state.canvas,
        shadowMap: {},
        setPixelRatio() {},
        setSize() {},
        render(scene) {
          state.renderCount += 1
          state.renderedScene = scene
        },
        dispose() {
          state.rendererDisposed = true
        },
      }
    },
    createResizeObserver(callback) {
      state.observerCallback = callback
      return {
        observe() {},
        disconnect() {
          state.observerDisconnected = true
        },
      }
    },
    requestAnimationFrame: scheduler.requestAnimationFrame,
    cancelAnimationFrame: scheduler.cancelAnimationFrame,
  })

  assert.equal(state.renderCount, 1)
  assert.equal(scheduler.callbacks.size, 1)
  assert.equal(state.renderedScene.getObjectByName('scene-ground').position.y, -0.02)
  assert.equal(state.renderedScene.getObjectByName('shower-water-droplets').count, 96)
  const start = getDropPosition(state.renderedScene, 0)
  scheduler.runNext(1000)
  scheduler.runNext(1040)
  const falling = getDropPosition(state.renderedScene, 0)
  assert.ok(Math.abs((start.y - falling.y) - 0.08) < 1e-6)
  assert.equal(scheduler.callbacks.size, 1)

  const resizedRenderCount = state.renderCount
  state.observerCallback()
  assert.equal(state.renderCount, resizedRenderCount + 1)
  dispose()
  dispose()

  assert.deepEqual(scheduler.cancelledIds, [3])
  assert.equal(scheduler.callbacks.size, 0)
  assert.equal(state.observerDisconnected, true)
  assert.equal(state.rendererDisposed, true)
  assert.equal(state.canvasRemoved, true)
  assert.equal(sharedDisposals, 0)
})

test('scene setup failures clean up without starting an animation loop', () => {
  const scheduler = createFrameScheduler()
  const state = {
    rendererDisposed: false,
    canvasRemoved: false,
    canvas: {
      style: {},
      remove() {
        state.canvasRemoved = true
      },
    },
  }
  const viewport = {
    appendChild() {},
    getBoundingClientRect() {
      return { width: 720, height: 480 }
    },
  }

  assert.throws(() => mountThirdQuestionScene(viewport, {}, {
    createRenderer() {
      return {
        domElement: state.canvas,
        shadowMap: {},
        setPixelRatio() {},
        setSize() {},
        render() {},
        dispose() {
          state.rendererDisposed = true
        },
      }
    },
    requestAnimationFrame: scheduler.requestAnimationFrame,
    cancelAnimationFrame: scheduler.cancelAnimationFrame,
  }), /shower model asset is required/)

  assert.equal(scheduler.callbacks.size, 0)
  assert.equal(state.rendererDisposed, true)
  assert.equal(state.canvasRemoved, true)
})
