import * as THREE from 'three'
import { createSecondQuestionFlightPath } from './second-question-flight-path.js'

const atomiumHeight = 2.55
const statueHeight = 2.8
const airplaneLength = 1.7
const landmarkSpacing = 12
const pathEndpointClearance = 0.18
const atomiumCorrection = new THREE.Euler(-Math.PI / 2, 0, 0)
const statueFacingCamera = new THREE.Euler(0, Math.PI, 0)
// The airplane's rear rudder is at negative Z, so the nose points along +Z.
const airplaneForwardAxis = new THREE.Vector3(0, 0, 1)

function getModelBounds(model) {
  model.updateWorldMatrix(true, true)
  return new THREE.Box3().setFromObject(model)
}

function enableModelShadows(model) {
  model.traverse((object) => {
    if (!object.isMesh) return
    object.castShadow = true
    object.receiveShadow = true
  })
}

function normalizeModel(model, targetLongestDimension, baseAtGround, rotation = new THREE.Euler()) {
  enableModelShadows(model)

  const normalizedRoot = new THREE.Group()
  normalizedRoot.rotation.copy(rotation)
  normalizedRoot.add(model)
  const initialBounds = getModelBounds(normalizedRoot)
  const initialSize = initialBounds.getSize(new THREE.Vector3())
  const longestDimension = Math.max(initialSize.x, initialSize.y, initialSize.z)
  if (!Number.isFinite(longestDimension) || longestDimension <= 0) {
    throw new Error(`Model "${model.name || 'unnamed'}" has invalid bounds.`)
  }

  normalizedRoot.scale.setScalar(targetLongestDimension / longestDimension)
  normalizedRoot.updateWorldMatrix(true, true)
  const scaledBounds = getModelBounds(normalizedRoot)
  const center = scaledBounds.getCenter(new THREE.Vector3())
  normalizedRoot.position.set(
    -center.x,
    baseAtGround ? -scaledBounds.min.y : -center.y,
    -center.z,
  )
  normalizedRoot.updateWorldMatrix(true, true)
  return normalizedRoot
}

function makeFlightPath(atomiumBounds, statueBounds) {
  const start = new THREE.Vector3(
    atomiumBounds.max.x + pathEndpointClearance,
    Math.max(0.7, atomiumBounds.max.y * 0.52),
    0,
  )
  const end = new THREE.Vector3(
    statueBounds.min.x - pathEndpointClearance,
    Math.max(0.7, statueBounds.max.y * 0.34),
    0,
  )
  const peakY = Math.max(atomiumBounds.max.y, statueBounds.max.y) + 0.8
  return createSecondQuestionFlightPath({ start, end, peakY })
}

export function createSecondQuestionModels({
  atomium: atomiumModel,
  'statue-of-liberty': statueModel,
  airplane: airplaneModel,
}) {
  const root = new THREE.Group()
  root.name = 'second-question-models'

  let flightPath
  let disposed = false

  try {
    const atomium = normalizeModel(atomiumModel, atomiumHeight, true, atomiumCorrection)
    atomium.name = 'atomium'
    atomium.position.x = -landmarkSpacing / 2
    root.add(atomium)

    const statue = normalizeModel(statueModel, statueHeight, true, statueFacingCamera)
    statue.name = 'statue-of-liberty'
    statue.position.x = landmarkSpacing / 2
    root.add(statue)
    root.updateWorldMatrix(true, true)

    const atomiumBounds = getModelBounds(atomium)
    const statueBounds = getModelBounds(statue)
    flightPath = makeFlightPath(atomiumBounds, statueBounds)

    const airplane = normalizeModel(airplaneModel, airplaneLength, false)
    airplane.name = 'airplane'
    airplane.position.copy(flightPath.curve.getPointAt(0.5))
    const forwardTangent = flightPath.curve.getTangentAt(0.5).normalize()
    airplane.quaternion.setFromUnitVectors(airplaneForwardAxis, forwardTangent)
    root.add(airplane, flightPath.root)
    root.updateWorldMatrix(true, true)

    return {
      root,
      atomium,
      statue,
      airplane,
      curve: flightPath.curve,
      flightPath,
      atomiumBounds,
      statueBounds,
      bounds: getModelBounds(root),
      dispose() {
        if (disposed) return
        disposed = true
        flightPath.dispose()
        root.clear()
      },
    }
  } catch (error) {
    flightPath?.dispose()
    root.clear()
    throw error
  }
}
