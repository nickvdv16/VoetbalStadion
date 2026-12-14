import * as THREE from 'three'

export const SECOND_QUESTION_ANIMATION_DEFAULTS = Object.freeze({
  // Retains the shipped-model speed from the shorter previous route.
  flightSpeed: 0.7362072923226268,
  pathOffsetY: 0.2,
})

// The airplane GLB is nose-forward on +Z and top-up on +Y.
const airplaneForwardAxis = new THREE.Vector3(0, 0, 1)
const worldUpAxis = new THREE.Vector3(0, 1, 0)
const maximumBankAngle = THREE.MathUtils.degToRad(7)
const gravitationalAcceleration = 9.81
const bankResponse = 10

export function createSecondQuestionAirplaneAnimation(
  airplane,
  flightPath,
  {
    flightSpeed = SECOND_QUESTION_ANIMATION_DEFAULTS.flightSpeed,
    pathOffsetY = SECOND_QUESTION_ANIMATION_DEFAULTS.pathOffsetY,
  } = {},
) {
  if (!airplane || !flightPath?.curve || !flightPath?.outboundCurve) {
    throw new Error('An airplane and complete flight path are required.')
  }
  if (!Number.isFinite(flightSpeed) || flightSpeed <= 0) {
    throw new Error('The airplane flight speed must be a positive finite value.')
  }
  if (!Number.isFinite(pathOffsetY) || pathOffsetY < 0) {
    throw new Error('The airplane path offset must be a non-negative finite value.')
  }

  const routeLength = flightPath.curve.getLength()
  const outboundLength = flightPath.outboundCurve.getLength()
  if (
    !Number.isFinite(routeLength)
    || routeLength <= 0
    || !Number.isFinite(outboundLength)
    || outboundLength <= 0
  ) {
    throw new Error('The flight path must have positive finite lengths.')
  }

  const position = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const projectedUp = new THREE.Vector3()
  const right = new THREE.Vector3()
  const orientationMatrix = new THREE.Matrix4()
  const previousTangent = new THREE.Vector3()
  const nextTangent = new THREE.Vector3()
  const tangentCross = new THREE.Vector3()
  const bankRotation = new THREE.Quaternion()
  const bankSampleDistance = Math.min(0.1, routeLength * 0.005)
  let distanceTravelled = 0
  let bankAngle = 0

  function applyPose(deltaSeconds = 0) {
    const normalizedDistance = distanceTravelled / routeLength
    flightPath.curve.getPointAt(normalizedDistance, position)
    flightPath.curve.getTangentAt(normalizedDistance, tangent).normalize()

    projectedUp.copy(worldUpAxis).addScaledVector(tangent, -worldUpAxis.dot(tangent))
    if (projectedUp.lengthSq() < 1e-8) {
      projectedUp.set(0, 0, 1).addScaledVector(tangent, -tangent.z)
    }
    projectedUp.normalize()
    right.crossVectors(projectedUp, tangent).normalize()
    projectedUp.crossVectors(tangent, right).normalize()
    orientationMatrix.makeBasis(right, projectedUp, tangent)

    airplane.position.copy(position).addScaledVector(worldUpAxis, pathOffsetY)
    airplane.quaternion.setFromRotationMatrix(orientationMatrix)

    const previousDistance = (distanceTravelled - bankSampleDistance + routeLength) % routeLength
    const nextDistance = (distanceTravelled + bankSampleDistance) % routeLength
    flightPath.curve.getTangentAt(previousDistance / routeLength, previousTangent).normalize()
    flightPath.curve.getTangentAt(nextDistance / routeLength, nextTangent).normalize()
    tangentCross.crossVectors(previousTangent, nextTangent)
    const signedTurn = Math.atan2(tangentCross.y, previousTangent.dot(nextTangent))
    const signedCurvature = signedTurn / (2 * bankSampleDistance)
    const targetBankAngle = THREE.MathUtils.clamp(
      -signedCurvature * flightSpeed ** 2 / gravitationalAcceleration,
      -maximumBankAngle,
      maximumBankAngle,
    )
    bankAngle += (targetBankAngle - bankAngle) * (1 - Math.exp(-bankResponse * deltaSeconds))
    airplane.quaternion.multiply(
      bankRotation.setFromAxisAngle(airplaneForwardAxis, bankAngle),
    )
  }

  function update(deltaSeconds) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new Error('The animation frame delta must be a non-negative finite value.')
    }

    distanceTravelled = (distanceTravelled + flightSpeed * deltaSeconds) % routeLength
    applyPose(deltaSeconds)
  }

  applyPose()

  return {
    speed: flightSpeed,
    routeLength,
    outboundLength,
    pathOffsetY,
    update,
    get distanceTravelled() {
      return distanceTravelled
    },
  }
}
