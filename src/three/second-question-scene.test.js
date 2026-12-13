import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { mountSecondQuestionScene } from './second-question-scene.js'

function createAsset(name, size) {
  const root = new THREE.Group()
  root.name = name
  root.add(new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial()))
  return root
}

test('static scene renders on setup and resize, then releases only owned resources', () => {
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

  let renderCount = 0
  let renderedScene
  let rendererDisposed = false
  let canvasRemoved = false
  let observerCallback
  let observerDisconnected = false
  const canvas = {
    style: {},
    remove() {
      canvasRemoved = true
    },
  }
  const viewport = {
    appendChild() {},
    getBoundingClientRect() {
      return { width: 720, height: 480 }
    },
  }
  const dispose = mountSecondQuestionScene(viewport, assets, {
    createRenderer() {
      return {
        domElement: canvas,
        shadowMap: {},
        setPixelRatio() {},
        setSize() {},
        render(scene) {
          renderCount += 1
          renderedScene = scene
        },
        dispose() {
          rendererDisposed = true
        },
      }
    },
    createResizeObserver(callback) {
      observerCallback = callback
      return {
        observe() {},
        disconnect() {
          observerDisconnected = true
        },
      }
    },
  })

  assert.equal(renderCount, 1)
  assert.equal(renderedScene.getObjectByName('scene-ground').position.y, 0)
  const atomiumBounds = new THREE.Box3().setFromObject(renderedScene.getObjectByName('atomium'))
  assert.ok(Math.abs(atomiumBounds.min.y) < 1e-6)
  observerCallback()
  assert.equal(renderCount, 2)

  dispose()
  assert.equal(observerDisconnected, true)
  assert.equal(rendererDisposed, true)
  assert.equal(canvasRemoved, true)
  assert.equal(sharedDisposals, 0)
})
