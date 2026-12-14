import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import {
  createSecondQuestionAirplaneAnimation,
  SECOND_QUESTION_ANIMATION_DEFAULTS,
} from './second-question-airplane-animation.js'
import { createSecondQuestionFlightPath } from './second-question-flight-path.js'

function createFlight() {
  const flightPath = createSecondQuestionFlightPath({
    start: new THREE.Vector3(-6, 5.4, 0),
    end: new THREE.Vector3(6, 5.7, 0),
    peakY: 6.5,
  })
  const airplane = new THREE.Group()
  airplane.position.copy(flightPath.curve.getPointAt(0))
  const tangent = flightPath.curve.getTangentAt(0).normalize()
  airplane.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent)
  const animation = createSecondQuestionAirplaneAnimation(airplane, flightPath)
  return { airplane, flightPath, animation }
}

function getOffsetPoint(point, pathOffsetY) {
  return point.clone().add(new THREE.Vector3(0, pathOffsetY, 0))
}

function assertAirplaneStaysAbovePath(airplane, flightPath, animation) {
  const routePoint = flightPath.curve.getPointAt(animation.distanceTravelled / animation.routeLength)
  assert.ok(Math.abs(airplane.position.y - routePoint.y - animation.pathOffsetY) < 1e-3)
}

function assertAirplaneFacesTangent(airplane, tangent) {
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(airplane.quaternion)
  assert.ok(forward.distanceTo(tangent.clone().normalize()) < 1e-3)

  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(airplane.quaternion)
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(airplane.quaternion)
  assert.ok(up.y > 0.9)
  assert.ok(Math.abs(right.y) < 0.15)
}

test('airplane follows both flight legs and faces its travel tangent through turnarounds', () => {
  const { airplane, flightPath, animation } = createFlight()
  assert.equal(animation.speed, SECOND_QUESTION_ANIMATION_DEFAULTS.flightSpeed)
  assert.ok(flightPath.outboundCurve.getTangentAt(0).y > 0)
  assertAirplaneFacesTangent(airplane, flightPath.outboundCurve.getTangentAt(0))
  assert.ok(Math.abs(
    airplane.position.y - flightPath.curve.getPointAt(0).y - animation.pathOffsetY,
  ) < 1e-8)
  const halfLegDuration = animation.outboundLength / (2 * animation.speed)

  animation.update(halfLegDuration)
  assert.ok(airplane.position.distanceTo(
    getOffsetPoint(flightPath.outboundCurve.getPointAt(0.5), animation.pathOffsetY),
  ) < 1e-3)
  assertAirplaneStaysAbovePath(airplane, flightPath, animation)
  assertAirplaneFacesTangent(airplane, flightPath.outboundCurve.getTangentAt(0.5))

  animation.update(halfLegDuration)
  assert.ok(airplane.position.distanceTo(
    getOffsetPoint(flightPath.outboundCurve.getPointAt(1), animation.pathOffsetY),
  ) < 1e-4)
  assert.ok(flightPath.outboundCurve.getTangentAt(1).y < 0)
  assertAirplaneFacesTangent(airplane, flightPath.outboundCurve.getTangentAt(1))

  const turnaroundDuration = flightPath.turnarounds[0].getLength() / animation.speed
  const previousForward = new THREE.Vector3(0, 0, 1).applyQuaternion(airplane.quaternion)
  const turnSamples = 20
  for (let index = 0; index < turnSamples; index += 1) {
    animation.update(turnaroundDuration / turnSamples)
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(airplane.quaternion)
    assert.ok(previousForward.dot(forward) > 0.9)
    previousForward.copy(forward)
    assertAirplaneFacesTangent(
      airplane,
      flightPath.curve.getTangentAt(animation.distanceTravelled / animation.routeLength),
    )
    assertAirplaneStaysAbovePath(airplane, flightPath, animation)
  }
  assert.ok(airplane.position.distanceTo(
    getOffsetPoint(flightPath.returnCurve.getPointAt(0), animation.pathOffsetY),
  ) < 1e-4)
  assert.ok(flightPath.returnCurve.getTangentAt(0).y > 0)
  assertAirplaneFacesTangent(airplane, flightPath.returnCurve.getTangentAt(0))

  animation.update(animation.outboundLength / animation.speed)
  assert.ok(airplane.position.distanceTo(
    getOffsetPoint(flightPath.returnCurve.getPointAt(1), animation.pathOffsetY),
  ) < 1e-4)
  assert.ok(flightPath.returnCurve.getTangentAt(1).y < 0)
  assertAirplaneFacesTangent(airplane, flightPath.returnCurve.getTangentAt(1))
  assertAirplaneStaysAbovePath(airplane, flightPath, animation)

  const originTurnaroundDuration = flightPath.turnarounds[1].getLength() / animation.speed
  for (let index = 0; index < turnSamples; index += 1) {
    const previousForward = new THREE.Vector3(0, 0, 1).applyQuaternion(airplane.quaternion)
    animation.update(originTurnaroundDuration / turnSamples)
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(airplane.quaternion)
    assert.ok(previousForward.dot(forward) > 0.9)
    assertAirplaneFacesTangent(
      airplane,
      flightPath.curve.getTangentAt(animation.distanceTravelled / animation.routeLength),
    )
    assertAirplaneStaysAbovePath(airplane, flightPath, animation)
  }
  assert.ok(airplane.position.distanceTo(
    getOffsetPoint(flightPath.curve.getPointAt(0), animation.pathOffsetY),
  ) < 1e-4)
  assertAirplaneFacesTangent(airplane, flightPath.curve.getTangentAt(0))
  flightPath.dispose()
})

test('arc-length updates keep travel speed even and loop without a position jump', () => {
  const { airplane, flightPath, animation } = createFlight()
  const loopDuration = animation.routeLength / animation.speed
  const step = loopDuration / 500
  const positions = []
  for (let index = 0; index < 500; index += 1) {
    animation.update(step)
    positions.push(airplane.position.clone())
  }

  const distances = positions.slice(1).map((position, index) => position.distanceTo(positions[index]))
  assert.ok(Math.max(...distances) / Math.min(...distances) < 1.03)

  const positionBeforeLoop = airplane.position.clone()
  const distanceBeforeLoop = animation.distanceTravelled
  animation.update(loopDuration)
  assert.ok(Math.abs(animation.distanceTravelled - distanceBeforeLoop) < 1e-6)
  assert.ok(airplane.position.distanceTo(positionBeforeLoop) < 1e-4)
  flightPath.dispose()
})

test('flight speed is configurable and invalid updates are rejected', () => {
  const flightPath = createSecondQuestionFlightPath({
    start: new THREE.Vector3(-4, 4, 0),
    end: new THREE.Vector3(4, 4, 0),
    peakY: 7,
  })
  const airplane = new THREE.Group()
  const animation = createSecondQuestionAirplaneAnimation(airplane, flightPath, {
    flightSpeed: 0.9,
    pathOffsetY: 0.35,
  })

  assert.equal(animation.speed, 0.9)
  assert.equal(animation.pathOffsetY, 0.35)
  assert.throws(() => animation.update(-0.1), /non-negative finite value/)
  assert.throws(() => createSecondQuestionAirplaneAnimation(airplane, flightPath, {
    flightSpeed: 0,
  }), /positive finite value/)
  assert.throws(() => createSecondQuestionAirplaneAnimation(airplane, flightPath, {
    pathOffsetY: -0.1,
  }), /non-negative finite value/)
  flightPath.dispose()
})
