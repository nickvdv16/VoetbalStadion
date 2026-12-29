import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createFifthQuestionChargingAnimation } from './fifth-question-charging-animation.js'

function createCanvasHarness() {
  const state = {
    texts: [],
    strokes: [],
  }
  let currentPath = []
  const context = {
    beginPath() {
      currentPath = []
    },
    arc(...values) {
      currentPath.push(values)
    },
    stroke() {
      state.strokes.push({
        arcs: currentPath,
        color: this.strokeStyle,
        lineWidth: this.lineWidth,
      })
    },
    fillRect() {},
    fillText(text) {
      state.texts.push(text)
    },
  }
  const canvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, '2d')
      return context
    },
  }
  return { canvas, state }
}

function createDisplay() {
  const geometry = new THREE.PlaneGeometry(3.2, 6.4)
  const display = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())
  display.position.z = 0.39
  return { display, geometry }
}

test('charging display synchronizes percentage and circular progress without redundant texture updates', () => {
  const { display } = createDisplay()
  const { canvas, state: drawing } = createCanvasHarness()
  const animation = createFifthQuestionChargingAnimation(display, {
    createCanvas: () => canvas,
    initialAnswer: 30000000,
  })
  const overlay = animation.overlay
  const texture = overlay.material.map

  assert.equal(overlay.parent, display)
  assert.equal(overlay.position.z, 0.002)
  assert.ok(Math.abs(overlay.geometry.parameters.width - 3.2) < 1e-6)
  assert.ok(Math.abs(overlay.geometry.parameters.height - 6.4) < 1e-6)
  assert.ok(Math.abs((canvas.width / canvas.height) - (3.2 / 6.4)) < 1e-6)
  assert.equal(drawing.texts.at(-1), '0%')

  const initialTextureVersion = texture.version
  assert.equal(animation.update(0.001), false)
  assert.equal(texture.version, initialTextureVersion)

  assert.equal(animation.update(1), true)
  assert.equal(drawing.texts.at(-1), '50%')
  const halfProgressStroke = drawing.strokes.at(-1)
  assert.equal(halfProgressStroke.color, '#37e36b')
  assert.ok(Math.abs(
    (halfProgressStroke.arcs[0][4] - halfProgressStroke.arcs[0][3]) - Math.PI,
  ) < 1e-8)

  const halfTextureVersion = texture.version
  assert.equal(animation.update(0.01), false)
  assert.equal(texture.version, halfTextureVersion)

  assert.equal(animation.update(1), true)
  assert.equal(drawing.texts.at(-1), '100%')
  const fullProgressStroke = drawing.strokes.at(-1)
  assert.ok(Math.abs(
    (fullProgressStroke.arcs[0][4] - fullProgressStroke.arcs[0][3]) - Math.PI * 2,
  ) < 1e-8)
  const fullTextureVersion = texture.version
  assert.equal(animation.update(0.5), false)
  assert.equal(drawing.texts.at(-1), '100%')
  assert.equal(texture.version, fullTextureVersion)

  assert.equal(animation.update(0.5), true)
  assert.equal(drawing.texts.at(-1), '0%')
  animation.dispose()
})

test('estimate controls charging speed and pauses without resetting progress', () => {
  const { display } = createDisplay()
  const { canvas, state: drawing } = createCanvasHarness()
  const animation = createFifthQuestionChargingAnimation(display, {
    createCanvas: () => canvas,
  })
  const { overlay } = animation
  const texture = overlay.material.map

  assert.equal(animation.update(6), false)
  assert.equal(drawing.texts.at(-1), '0%')

  animation.setAnswer(15000000)
  assert.equal(animation.update(3.5), true)
  assert.equal(drawing.texts.at(-1), '50%')

  const textureVersion = texture.version
  animation.setAnswer(0)
  assert.equal(animation.update(5), false)
  assert.equal(drawing.texts.at(-1), '50%')
  assert.equal(texture.version, textureVersion)

  animation.setAnswer(30000000)
  assert.equal(animation.update(0.5), true)
  assert.equal(drawing.texts.at(-1), '75%')
  assert.equal(overlay, animation.overlay)
  assert.equal(texture, overlay.material.map)

  assert.equal(animation.update(0.5), true)
  assert.equal(drawing.texts.at(-1), '100%')
  animation.dispose()
})

test('charging duration varies within bounds and invalid estimates are rejected', () => {
  const { display } = createDisplay()
  const { canvas, state: drawing } = createCanvasHarness()
  const animation = createFifthQuestionChargingAnimation(display, {
    createCanvas: () => canvas,
  })

  animation.setAnswer(1)
  assert.equal(animation.update(6), true)
  assert.equal(drawing.texts.at(-1), '50%')
  animation.dispose()

  const midpointDrawing = createCanvasHarness()
  const midpoint = createFifthQuestionChargingAnimation(display, {
    createCanvas: () => midpointDrawing.canvas,
  })
  midpoint.setAnswer(15000000)
  assert.equal(midpoint.update(3.5), true)
  assert.equal(midpointDrawing.state.texts.at(-1), '50%')
  midpoint.dispose()

  const referenceDrawing = createCanvasHarness()
  const referenceEstimate = createFifthQuestionChargingAnimation(display, {
    createCanvas: () => referenceDrawing.canvas,
  })
  referenceEstimate.setAnswer(14500000)
  assert.equal(referenceEstimate.update(43 / 12), true)
  assert.equal(referenceDrawing.state.texts.at(-1), '50%')
  referenceEstimate.dispose()

  const maximumDrawing = createCanvasHarness()
  const maximum = createFifthQuestionChargingAnimation(display, {
    createCanvas: () => maximumDrawing.canvas,
  })
  maximum.setAnswer(30000000)
  assert.equal(maximum.update(1), true)
  assert.equal(maximumDrawing.state.texts.at(-1), '50%')
  assert.equal(maximum.update(1), true)
  assert.equal(maximumDrawing.state.texts.at(-1), '100%')
  maximum.dispose()

  const invalid = createFifthQuestionChargingAnimation(display, {
    createCanvas: () => createCanvasHarness().canvas,
  })
  assert.throws(() => invalid.setAnswer(Number.NaN), /finite number/)
  invalid.dispose()
})

test('charging display disposes its overlay resources exactly once', () => {
  const { display } = createDisplay()
  const { canvas } = createCanvasHarness()
  const animation = createFifthQuestionChargingAnimation(display, {
    createCanvas: () => canvas,
  })
  const { overlay } = animation
  const resources = [overlay.geometry, overlay.material, overlay.material.map]
  const disposedResources = new Set()
  resources.forEach((resource) => {
    resource.addEventListener('dispose', () => disposedResources.add(resource))
  })

  animation.dispose()
  animation.dispose()

  assert.equal(overlay.parent, null)
  assert.deepEqual(disposedResources, new Set(resources))
  assert.equal(canvas.width, 0)
  assert.equal(canvas.height, 0)
  assert.equal(animation.update(1), false)
})

test('charging display rejects invalid screen geometry and missing canvas contexts', () => {
  const invalidDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(0, 0),
    new THREE.MeshBasicMaterial(),
  )
  assert.throws(
    () => createFifthQuestionChargingAnimation(invalidDisplay, {
      createCanvas: createCanvasHarness,
    }),
    /invalid dimensions/,
  )

  const { display } = createDisplay()
  assert.throws(
    () => createFifthQuestionChargingAnimation(display, {
      createCanvas: () => ({
        width: 0,
        height: 0,
        getContext: () => null,
      }),
    }),
    /2D canvas context/,
  )
})
