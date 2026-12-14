import * as THREE from 'three'
import { createSecondQuestionFlightPath } from './second-question-flight-path.js'

const atomiumSize = 3.8
const statueSize = 4.2
const airplaneLength = 1.9
const landmarkSpacing = 14
const flightPathSettings = Object.freeze({
  horizontalEndpointClearance: 0.8,
  peakBaseClearance: 0.65,
  atomiumEndpointClearance: 0.55,
  statueEndpointClearance: 0.25,
  peakClearance: 0.35,
  returnLaneOffset: 4,
  turnaroundRadius: 2,
  airplanePathOffsetY: 0.2,
})
const atomiumCorrection = new THREE.Euler(-Math.PI / 2, 0, 0)
const statueFacingCamera = new THREE.Euler(0, Math.PI, 0)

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

function makeFlightPath(atomiumBounds, statueBounds, airplaneRadius) {
  const peakBaseY = Math.max(atomiumBounds.max.y, statueBounds.max.y)
    + airplaneRadius
    + flightPathSettings.peakBaseClearance
  const start = new THREE.Vector3(
    atomiumBounds.max.x + flightPathSettings.horizontalEndpointClearance,
    atomiumBounds.max.y + airplaneRadius + flightPathSettings.atomiumEndpointClearance,
    0,
  )
  const end = new THREE.Vector3(
    statueBounds.min.x - flightPathSettings.horizontalEndpointClearance,
    statueBounds.max.y + airplaneRadius + flightPathSettings.statueEndpointClearance,
    0,
  )
  const peakY = peakBaseY + flightPathSettings.peakClearance
  return createSecondQuestionFlightPath({
    start,
    end,
    peakY,
    returnLaneOffset: flightPathSettings.returnLaneOffset,
    turnaroundRadius: flightPathSettings.turnaroundRadius,
  })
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
    const atomium = normalizeModel(atomiumModel, atomiumSize, true, atomiumCorrection)
    atomium.name = 'atomium'
    atomium.position.x = -landmarkSpacing / 2
    root.add(atomium)

    const statue = normalizeModel(statueModel, statueSize, true, statueFacingCamera)
    statue.name = 'statue-of-liberty'
    statue.position.x = landmarkSpacing / 2
    root.add(statue)
    root.updateWorldMatrix(true, true)

    const atomiumBounds = getModelBounds(atomium)
    const statueBounds = getModelBounds(statue)
    const airplane = normalizeModel(airplaneModel, airplaneLength, false)
    airplane.name = 'airplane'
    const airplaneSphere = getModelBounds(airplane).getBoundingSphere(new THREE.Sphere())
    flightPath = makeFlightPath(atomiumBounds, statueBounds, airplaneSphere.radius)
    airplane.position.copy(flightPath.curve.getPointAt(0))
    airplane.position.y += flightPathSettings.airplanePathOffsetY
    root.add(airplane, flightPath.root)
    root.updateWorldMatrix(true, true)
    const sweptEnvelopePadding = new THREE.Vector3(
      airplaneSphere.radius + 0.05,
      airplaneSphere.radius + flightPathSettings.airplanePathOffsetY + 0.05,
      airplaneSphere.radius + 0.05,
    )
    const bounds = getModelBounds(root).union(
      flightPath.bounds.clone().expandByVector(sweptEnvelopePadding),
    )

    return {
      root,
      atomium,
      statue,
      airplane,
      curve: flightPath.curve,
      flightPath,
      atomiumBounds,
      statueBounds,
      airplaneRadius: airplaneSphere.radius,
      airplanePathOffsetY: flightPathSettings.airplanePathOffsetY,
      bounds,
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
