import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createSecondQuestionFlightPath } from './second-question-flight-path.js'

function createPath(options = {}) {
  return createSecondQuestionFlightPath({
    start: new THREE.Vector3(-6, 1, 0),
    end: new THREE.Vector3(6, 1, 0),
    peakY: 3.6,
    ...options,
  })
}

test('bidirectional flight path reuses the upward outbound curve and dashed styling', () => {
  const path = createPath()
  const midpoint = path.outboundCurve.getPointAt(0.5)
  const dashes = path.root.children[0]
  const returnStartOffset = path.returnCurve.v0.clone().sub(path.outboundCurve.v3)

  assert.ok(Math.abs(midpoint.y - 3.6) < 1e-3)
  assert.equal(dashes.count, path.dashCount)
  assert.ok(path.dashCount > 10)
  assert.equal(dashes.material.color.getHexString(), '818681')
  assert.deepEqual(returnStartOffset.toArray(), [0, 0, 4])
  assert.ok(path.curve.getPointAt(0).distanceTo(path.curve.getPointAt(1)) < 1e-6)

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

test('flight arc retains its peak with lower endpoints and gradual pitch transitions', () => {
  const path = createPath({
    start: new THREE.Vector3(-6, 1, 0),
    end: new THREE.Vector3(6, 1.4, 0),
  })
  const pitchAt = (curve, parameter) => {
    const tangent = curve.getTangent(parameter).normalize()
    return Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z))
  }

  assert.ok(path.outboundCurve instanceof THREE.CubicBezierCurve3)
  assert.ok(path.returnCurve instanceof THREE.CubicBezierCurve3)
  assert.ok(path.outboundCurve.getPoint(0).distanceTo(new THREE.Vector3(-6, 1, 0)) < 1e-6)
  assert.ok(path.outboundCurve.getPoint(1).distanceTo(new THREE.Vector3(6, 1.4, 0)) < 1e-6)
  assert.ok(Math.abs(path.outboundCurve.getPoint(0.5).y - 3.6) < 1e-6)
  assert.ok(Math.abs(path.outboundCurve.v1.y - path.outboundCurve.v2.y) < 1e-6)
  assert.ok(pitchAt(path.outboundCurve, 0) > 0)
  assert.ok(pitchAt(path.outboundCurve, 1) < 0)
  assert.ok(pitchAt(path.outboundCurve, 0.1) > pitchAt(path.outboundCurve, 0))
  assert.ok(pitchAt(path.outboundCurve, 0.2) > pitchAt(path.outboundCurve, 0.1))
  assert.ok(pitchAt(path.outboundCurve, 0.4) < pitchAt(path.outboundCurve, 0.2))
  assert.ok(pitchAt(path.outboundCurve, 0.6) < 0)

  let maximum = { height: -Infinity, parameter: 0 }
  for (let index = 0; index <= 100; index += 1) {
    const parameter = index / 100
    const height = path.outboundCurve.getPoint(parameter).y
    if (height > maximum.height) maximum = { height, parameter }
    if (index > 0) {
      assert.ok(
        Math.abs(
          pitchAt(path.outboundCurve, parameter)
            - pitchAt(path.outboundCurve, (index - 1) / 100),
        ) < 0.05,
      )
    }
  }
  assert.ok(Math.abs(maximum.height - 3.6) < 0.005)
  assert.ok(Math.abs(maximum.parameter - 0.5) < 0.03)

  for (let index = 1; index <= 100; index += 1) {
    assert.ok(
      path.outboundCurve.getPoint(index / 100).x
        > path.outboundCurve.getPoint((index - 1) / 100).x,
    )
  }

  for (const parameter of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
    const outboundPoint = path.outboundCurve.getPoint(parameter)
    const returnPoint = path.returnCurve.getPoint(1 - parameter)
    assert.ok(Math.abs(outboundPoint.y - returnPoint.y) < 1e-6)
    assert.ok(Math.abs(outboundPoint.x - returnPoint.x) < 1e-6)
  }

  path.dispose()
})

test('turnaround connectors are position- and tangent-continuous', () => {
  const path = createPath()
  const curves = [
    path.outboundCurve,
    path.turnarounds[0],
    path.returnCurve,
    path.turnarounds[1],
  ]

  for (let index = 0; index < curves.length; index += 1) {
    const current = curves[index]
    const next = curves[(index + 1) % curves.length]
    assert.ok(current.getPointAt(1).distanceTo(next.getPointAt(0)) < 1e-6)
    assert.ok(current.getTangentAt(1).dot(next.getTangentAt(0)) > 0.99)
  }

  const sampleCount = 40
  const samples = Array.from({ length: sampleCount + 1 }, (_, index) => (
    path.curve.getPointAt(index / sampleCount)
  ))
  const distances = samples.slice(1).map((point, index) => point.distanceTo(samples[index]))
  const minDistance = Math.min(...distances)
  const maxDistance = Math.max(...distances)
  assert.ok(maxDistance / minDistance < 1.03)

  path.dispose()
})

test('flight path rejects degenerate endpoints and invalid turnaround settings', () => {
  assert.throws(() => createSecondQuestionFlightPath({
    start: new THREE.Vector3(1, 1, 1),
    end: new THREE.Vector3(1, 1, 1),
    peakY: 2,
  }), /endpoints must be different/)

  assert.throws(() => createPath({ turnaroundRadius: 0 }), /positive finite values/)
  assert.throws(() => createPath({ returnLaneOffset: Number.NaN }), /positive finite values/)
})
