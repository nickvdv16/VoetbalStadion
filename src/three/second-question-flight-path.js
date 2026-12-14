import * as THREE from 'three'

const dashLength = 0.18
const gapLength = 0.12
const dashRadius = 0.025
const dashAxis = new THREE.Vector3(0, 1, 0)
const routeSamples = 1024

export function createSecondQuestionFlightPath({
  start,
  end,
  peakY,
  returnLaneOffset = 4,
  turnaroundRadius = 2,
}) {
  const pathStart = start.clone()
  const pathEnd = end.clone()
  if (pathStart.distanceToSquared(pathEnd) <= Number.EPSILON) {
    throw new Error('The flight path endpoints must be different.')
  }
  if (
    !Number.isFinite(returnLaneOffset)
    || returnLaneOffset <= 0
    || !Number.isFinite(turnaroundRadius)
    || turnaroundRadius <= 0
  ) {
    throw new Error('The return lane offset and turnaround radius must be positive finite values.')
  }

  const controlFraction = 0.65
  const controlY = (8 * peakY - pathStart.y - pathEnd.y) / 6
  const controlOne = new THREE.Vector3().lerpVectors(pathStart, pathEnd, controlFraction)
  const controlTwo = new THREE.Vector3().lerpVectors(pathStart, pathEnd, 1 - controlFraction)
  controlOne.y = controlY
  controlTwo.y = controlY
  const outboundCurve = new THREE.CubicBezierCurve3(pathStart, controlOne, controlTwo, pathEnd)
  outboundCurve.arcLengthDivisions = 200
  outboundCurve.updateArcLengths()

  const returnOffset = new THREE.Vector3(0, 0, returnLaneOffset)
  const returnHorizontalCurve = new THREE.CubicBezierCurve3(
    outboundCurve.v3.clone().add(returnOffset),
    outboundCurve.v2.clone().add(returnOffset),
    outboundCurve.v1.clone().add(returnOffset),
    outboundCurve.v0.clone().add(returnOffset),
  )
  const returnCurve = returnHorizontalCurve
  returnCurve.arcLengthDivisions = 200
  returnCurve.updateArcLengths()

  const startTangent = outboundCurve.getTangentAt(0).normalize()
  const endTangent = outboundCurve.getTangentAt(1).normalize()
  const turnaroundHandleLength = (4 / 3) * turnaroundRadius
  const destinationTurnaround = new THREE.CubicBezierCurve3(
    outboundCurve.v3.clone(),
    outboundCurve.v3.clone().addScaledVector(endTangent, turnaroundHandleLength),
    returnCurve.v0.clone().addScaledVector(endTangent, turnaroundHandleLength),
    returnCurve.v0.clone(),
  )
  const originTurnaround = new THREE.CubicBezierCurve3(
    returnCurve.v3.clone(),
    returnCurve.v3.clone().addScaledVector(startTangent, -turnaroundHandleLength),
    outboundCurve.v0.clone().addScaledVector(startTangent, -turnaroundHandleLength),
    outboundCurve.v0.clone(),
  )
  const curve = new THREE.CurvePath()
  curve.arcLengthDivisions = 2048
  curve.add(outboundCurve)
  curve.add(destinationTurnaround)
  curve.add(returnCurve)
  curve.add(originTurnaround)
  curve.updateArcLengths()

  const curveLength = curve.getLength()
  if (!Number.isFinite(curveLength) || curveLength <= 0) {
    throw new Error('The flight path must have a positive finite length.')
  }

  const bounds = new THREE.Box3().makeEmpty()
  const boundsPosition = new THREE.Vector3()
  for (let index = 0; index <= routeSamples; index += 1) {
    curve.getPointAt(index / routeSamples, boundsPosition)
    bounds.expandByPoint(boundsPosition)
  }

  const dashCount = Math.ceil(curveLength / (dashLength + gapLength))
  const geometry = new THREE.CylinderGeometry(
    dashRadius,
    dashRadius,
    1,
    8,
  )
  const material = new THREE.MeshStandardMaterial({
    color: '#818681',
    roughness: 0.85,
    metalness: 0,
  })
  const dashes = new THREE.InstancedMesh(geometry, material, dashCount)
  dashes.name = 'flight-path-dashes'
  dashes.castShadow = false
  dashes.receiveShadow = false

  const position = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const rotation = new THREE.Quaternion()
  const scale = new THREE.Vector3(1, 1, 1)
  const transform = new THREE.Object3D()

  for (let index = 0; index < dashCount; index += 1) {
    const distance = index * (dashLength + gapLength)
    const currentDashLength = Math.min(dashLength, curveLength - distance)
    const normalizedDistance = (distance + currentDashLength / 2) / curveLength
    curve.getPointAt(normalizedDistance, position)
    curve.getTangentAt(normalizedDistance, tangent).normalize()
    rotation.setFromUnitVectors(dashAxis, tangent)
    scale.set(1, currentDashLength, 1)
    transform.position.copy(position)
    transform.quaternion.copy(rotation)
    transform.scale.copy(scale)
    transform.updateMatrix()
    dashes.setMatrixAt(index, transform.matrix)
  }
  dashes.instanceMatrix.needsUpdate = true

  const root = new THREE.Group()
  root.name = 'flight-path'
  root.add(dashes)

  let disposed = false
  return {
    curve,
    outboundCurve,
    returnCurve,
    turnarounds: [destinationTurnaround, originTurnaround],
    bounds,
    root,
    dashCount,
    dashLength,
    gapLength,
    dispose() {
      if (disposed) return
      disposed = true
      geometry.dispose()
      material.dispose()
      root.clear()
    },
  }
}
