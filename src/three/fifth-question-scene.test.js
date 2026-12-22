import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { mountFifthQuestionScene } from './fifth-question-scene.js'

function createPhoneAsset() {
  const phone = new THREE.Group()
  phone.name = 'iphone'
  const bodyGeometry = new THREE.BoxGeometry(2, 4, 0.3)
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: '#222222' })
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial)
  phone.add(body)

  const screenGeometry = new THREE.PlaneGeometry(1.8, 3.8)
  const screenMaterial = new THREE.MeshStandardMaterial({
    color: '#111111',
    emissive: '#111111',
  })
  const screen = new THREE.Mesh(screenGeometry, screenMaterial)
  screen.name = 'iphone-screen'
  screen.position.z = 0.151
  phone.add(screen)
  return { phone, bodyGeometry, bodyMaterial, screenGeometry, screenMaterial }
}

function createSceneHarness() {
  let nextFrameId = 0
  const frameCallbacks = new Map()
  const state = {
    renderCount: 0,
    rendererDisposed: false,
    canvasRemoved: false,
    observerCallback: undefined,
    observerDisconnected: false,
    chargingAnimationDisposed: false,
    chargingAnimationDeltas: [],
    cancelledFrameIds: [],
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
      return { width: 720, height: 640 }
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
    createChargingAnimation(display, { initialAnswer }) {
      state.chargingDisplay = display
      state.initialAnswer = initialAnswer
      return {
        setAnswer(answer) {
          state.answer = answer
        },
        update(delta) {
          state.chargingAnimationDeltas.push(delta)
        },
        dispose() {
          state.chargingAnimationDisposed = true
        },
      }
    },
    requestAnimationFrame(callback) {
      const id = ++nextFrameId
      frameCallbacks.set(id, callback)
      return id
    },
    cancelAnimationFrame(id) {
      state.cancelledFrameIds.push(id)
      frameCallbacks.delete(id)
    },
  }

  return {
    state,
    viewport,
    options,
    runNextFrame(timestamp) {
      const [id, callback] = frameCallbacks.entries().next().value
      frameCallbacks.delete(id)
      callback(timestamp)
    },
    pendingFrames: () => frameCallbacks.size,
  }
}

test('smartphone scene frames the display and disposes only its owned resources', () => {
  const { phone, bodyGeometry, bodyMaterial, screenGeometry, screenMaterial } = createPhoneAsset()
  const sharedResources = [bodyGeometry, bodyMaterial, screenGeometry, screenMaterial]
  const sharedDisposals = new Set()
  sharedResources.forEach((resource) => {
    resource.addEventListener('dispose', () => sharedDisposals.add(resource))
  })

  const {
    state,
    viewport,
    options,
    runNextFrame,
    pendingFrames,
  } = createSceneHarness()
  const sceneController = mountFifthQuestionScene(viewport, { iphone: phone }, options)
  const iphone = state.renderedScene.getObjectByName('iphone')
  const screen = state.renderedScene.getObjectByName('iphone-screen')
  const ground = state.renderedScene.getObjectByName('scene-ground')
  const phoneBounds = new THREE.Box3().setFromObject(iphone)
  const screenNormal = new THREE.Vector3(0, 0, 1)
    .transformDirection(screen.matrixWorld)
  const cameraDirection = state.renderedCamera.position.clone()
    .sub(screen.getWorldPosition(new THREE.Vector3()))
    .normalize()
  const ownedResources = [ground.geometry, ground.material]
  const ownedDisposals = new Set()
  ownedResources.forEach((resource) => {
    resource.addEventListener('dispose', () => ownedDisposals.add(resource))
  })

  assert.equal(state.renderCount, 1)
  assert.equal(state.chargingDisplay, screen)
  assert.equal(state.initialAnswer, 0)
  assert.equal(sceneController.setAnswer(100000), true)
  assert.equal(state.answer, 100000)
  assert.equal(pendingFrames(), 1)
  assert.ok(Math.abs(phoneBounds.getSize(new THREE.Vector3()).y - 7.6) < 1e-6)
  assert.ok(screenNormal.dot(cameraDirection) > 0.9)
  assert.equal(ground.geometry.parameters.width, 12)
  assert.equal(ground.geometry.parameters.height, 10)
  assert.equal(screen.castShadow, true)

  state.observerCallback()
  assert.equal(state.renderCount, 2)

  runNextFrame(1000)
  assert.equal(state.renderCount, 3)
  assert.deepEqual(state.chargingAnimationDeltas, [0])
  assert.equal(pendingFrames(), 1)

  runNextFrame(1016)
  assert.equal(state.renderCount, 4)
  assert.deepEqual(state.chargingAnimationDeltas, [0, 0.016])
  assert.equal(pendingFrames(), 1)

  sceneController.dispose()
  sceneController.dispose()
  assert.equal(sceneController.setAnswer(0), false)
  assert.equal(state.observerDisconnected, true)
  assert.equal(state.rendererDisposed, true)
  assert.equal(state.canvasRemoved, true)
  assert.equal(state.chargingAnimationDisposed, true)
  assert.deepEqual(state.cancelledFrameIds, [3])
  assert.equal(pendingFrames(), 0)
  assert.deepEqual(ownedDisposals, new Set(ownedResources))
  assert.deepEqual(sharedDisposals, new Set())
})

test('smartphone scene setup failures dispose renderer and owned geometry', () => {
  const { phone } = createPhoneAsset()
  const { state, viewport, options } = createSceneHarness()
  options.createResizeObserver = () => {
    throw new Error('observer setup failed')
  }

  assert.throws(
    () => mountFifthQuestionScene(viewport, { iphone: phone }, options),
    /observer setup failed/,
  )
  assert.equal(state.rendererDisposed, true)
  assert.equal(state.canvasRemoved, true)
})
