import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createSecondQuestionFlightPath } from './second-question-flight-path.js'

test('flight path forms an upward curve with evenly spaced visible dashes', () => {
  const path = createSecondQuestionFlightPath({
    start: new THREE.Vector3(-2, 0.8, 0),
    end: new THREE.Vector3(2, 1, 0),
    peakY: 3.2,
  })

  const midpoint = path.curve.getPointAt(0.5)
  const dashes = path.root.children[0]
  assert.ok(midpoint.y > 3.1)
  assert.equal(dashes.count, path.dashCount)
  assert.ok(path.dashCount > 10)
  assert.equal(dashes.material.color.getHexString(), '818681')

  const matrix = new THREE.Matrix4()
  const first = new THREE.Vector3()
  const second = new THREE.Vector3()
  dashes.getMatrixAt(0, matrix)
  first.setFromMatrixPosition(matrix)
  dashes.getMatrixAt(1, matrix)
  second.setFromMatrixPosition(matrix)
  assert.ok(Math.abs(first.distanceTo(second) - (path.dashLength + path.gapLength)) < 0.02)

  path.dispose()
})

test('flight path rejects degenerate endpoints', () => {
  assert.throws(() => createSecondQuestionFlightPath({
    start: new THREE.Vector3(1, 1, 1),
    end: new THREE.Vector3(1, 1, 1),
    peakY: 2,
  }), /endpoints must be different/)
})

test('flight path uses a wide, gradual arc for separated landmarks', () => {
  const path = createSecondQuestionFlightPath({
    start: new THREE.Vector3(-6, 1, 0),
    end: new THREE.Vector3(6, 1, 0),
    peakY: 3.6,
  })

  const midpoint = path.curve.getPointAt(0.5)
  const departure = path.curve.getTangentAt(0).normalize()

  assert.ok(Math.abs(midpoint.y - 3.6) < 1e-3)
  assert.ok(departure.y < 0.7)
  path.dispose()
})
