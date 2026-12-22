import assert from 'node:assert/strict'
import test from 'node:test'
import { mountFourthQuestionScene } from './fourth-question-scene.js'

function createSceneHarness() {
  const state = {
    renderCount: 0,
    rendererDisposed: false,
    canvasRemoved: false,
    observerCallback: undefined,
    observerDisconnected: false,
    renderedScene: undefined,
    renderedCamera: undefined,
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
  const options = {
    createRenderer() {
      return {
        domElement: state.canvas,
        shadowMap: {},
        setPixelRatio() {},
        setSize() {},
        render(scene, camera) {
          state.renderCount += 1
          state.renderedScene = scene
          state.renderedCamera = camera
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
  }

  return { state, viewport, options }
}

test('forest scene renders a lightweight forest and disposes its resources', () => {
  const { state, viewport, options } = createSceneHarness()
  const sceneController = mountFourthQuestionScene(viewport, options)
  const forest = state.renderedScene.getObjectByName('forest-root')
  const forestMeshes = [...forest.children]
  const ground = state.renderedScene.getObjectByName('scene-ground')
  const ownedResources = new Set([
    ...forestMeshes.flatMap((mesh) => [mesh.geometry, mesh.material]),
    ground.geometry,
    ground.material,
  ])
  const disposedResources = new Set()
  ownedResources.forEach((resource) => {
    resource.addEventListener('dispose', () => disposedResources.add(resource))
  })
  const instanceMatrices = forestMeshes.map(
    (mesh) => mesh.instanceMatrix.array.slice(),
  )

  assert.equal(state.renderCount, 1)
  assert.equal(ground.position.y, -0.03)
  assert.equal(state.renderedCamera.zoom, 1.35)
  assert.equal(ground.geometry.parameters.width, 17)
  assert.equal(ground.geometry.parameters.height, 12)
  assert.deepEqual(forestMeshes.map((mesh) => mesh.count), [0, 0, 0, 0])
  assert.deepEqual(forestMeshes.map((mesh) => mesh.instanceMatrix.count), [200, 200, 200, 200])
  assert.equal(sceneController.setAnswer(0), false)

  const resizedRenderCount = state.renderCount
  assert.equal(sceneController.setAnswer(5000), true)
  assert.deepEqual(forestMeshes.map((mesh) => mesh.count), [100, 100, 100, 100])
  assert.equal(state.renderCount, resizedRenderCount + 1)
  assert.equal(sceneController.setAnswer(2500), true)
  assert.deepEqual(forestMeshes.map((mesh) => mesh.count), [50, 50, 50, 50])
  assert.equal(sceneController.setAnswer(0), true)
  assert.deepEqual(forestMeshes.map((mesh) => mesh.count), [0, 0, 0, 0])
  assert.equal(sceneController.setAnswer(10000), true)
  assert.deepEqual(forestMeshes.map((mesh) => mesh.count), [200, 200, 200, 200])
  assert.equal(sceneController.setAnswer(10000), false)
  assert.deepEqual(
    forestMeshes.map((mesh) => mesh.instanceMatrix.array),
    instanceMatrices,
  )
  assert.deepEqual([...forest.children], forestMeshes)

  state.observerCallback()
  assert.equal(state.renderCount, resizedRenderCount + 5)

  sceneController.dispose()
  sceneController.dispose()
  assert.equal(sceneController.setAnswer(0), false)
  assert.equal(state.observerDisconnected, true)
  assert.equal(state.rendererDisposed, true)
  assert.equal(state.canvasRemoved, true)
  assert.deepEqual(disposedResources, ownedResources)
})

test('forest scene applies the current answer before its first render', () => {
  const { state, viewport, options } = createSceneHarness()
  mountFourthQuestionScene(viewport, {
    ...options,
    initialAnswer: 2500,
  })

  const forest = state.renderedScene.getObjectByName('forest-root')
  assert.deepEqual(
    forest.children.map((mesh) => mesh.count),
    [50, 50, 50, 50],
  )
})

test('forest scene setup failures dispose the renderer', () => {
  const { state, viewport, options } = createSceneHarness()
  options.createResizeObserver = () => {
    throw new Error('observer setup failed')
  }

  assert.throws(
    () => mountFourthQuestionScene(viewport, options),
    /observer setup failed/,
  )
  assert.equal(state.rendererDisposed, true)
  assert.equal(state.canvasRemoved, true)
})
