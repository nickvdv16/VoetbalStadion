import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { mountSecondQuestionScene } from './second-question-scene.js'

function createAsset(name, size) {
  const root = new THREE.Group()
  root.add(new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial()))
  root.name = name
  return root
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

function createRendererFactory(state) {
  return () => ({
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
  })
}

test('scene animates with one frame loop and releases only owned resources', () => {
  const assets = {
    atomium: createAsset('atomium', [2, 2, 2]),
    'statue-of-liberty': createAsset('statue', [1, 3, 1]),
    airplane: createAsset('airplane', [1, 0.5, 2]),
  }
  const sharedGeometries = []
  Object.values(assets).forEach((asset) => {
    asset.traverse((object) => {
      if (object.isMesh) sharedGeometries.push(object.geometry)
    })
  })
  let sharedDisposals = 0
  sharedGeometries.forEach((geometry) => {
    geometry.dispose = () => {
      sharedDisposals += 1
    }
  })

  const scheduler = createFrameScheduler()
  const state = {
    renderCount: 0,
    renderedScene: undefined,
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
  const dispose = mountSecondQuestionScene(viewport, assets, {
    createRenderer: createRendererFactory(state),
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
  assert.equal(state.renderedScene.getObjectByName('scene-ground').position.y, 0)
  const airplane = state.renderedScene.getObjectByName('airplane')
  const route = state.renderedScene.getObjectByName('flight-path')
  const start = airplane.position.clone()
  scheduler.runNext(1000)
  assert.equal(state.renderCount, 2)
  assert.equal(scheduler.callbacks.size, 1)
  assert.ok(airplane.position.distanceTo(start) < 1e-8)

  scheduler.runNext(3000)
  assert.equal(state.renderCount, 3)
  assert.equal(scheduler.callbacks.size, 1)
  const delayedFrameMovement = airplane.position.distanceTo(start)
  assert.ok(delayedFrameMovement > 0)
  assert.ok(delayedFrameMovement < 0.2)
  const resizedRenderCount = state.renderCount
  state.observerCallback()
  assert.equal(state.renderCount, resizedRenderCount + 1)
  assert.ok(route.children.length > 0)

  dispose()
  dispose()
  assert.equal(scheduler.callbacks.size, 0)
  assert.deepEqual(scheduler.cancelledIds, [3])
  assert.equal(state.observerDisconnected, true)
  assert.equal(state.rendererDisposed, true)
  assert.equal(state.canvasRemoved, true)
  assert.equal(sharedDisposals, 0)
})

test('scene initialization failure never starts the animation loop', () => {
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

  assert.throws(() => mountSecondQuestionScene(viewport, {
    atomium: createAsset('atomium', [2, 2, 2]),
    'statue-of-liberty': createAsset('statue', [1, 3, 1]),
    airplane: createAsset('airplane', [1, 0.5, 2]),
  }, {
    createRenderer() {
      return {
        domElement: state.canvas,
        shadowMap: {},
        setPixelRatio() {},
        setSize() {},
        render() {
          throw new Error('render failure')
        },
        dispose() {
          state.rendererDisposed = true
        },
      }
    },
    createResizeObserver() {
      return {
        observe() {},
        disconnect() {},
      }
    },
    requestAnimationFrame: scheduler.requestAnimationFrame,
    cancelAnimationFrame: scheduler.cancelAnimationFrame,
  }), /render failure/)

  assert.equal(scheduler.callbacks.size, 0)
  assert.equal(state.rendererDisposed, true)
  assert.equal(state.canvasRemoved, true)
})
