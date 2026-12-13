import * as THREE from 'three'

export const ENTRANCE_TRANSITION_DURATION_MS = 3500

const APPROACH_DISTANCE = 6
const PORTAL_WALL_MARGIN = 2.5
const LOOK_AHEAD_PROGRESS = 0.1
const LOOK_AT_PORTAL_START = 0.8
const LANDING_LOOK_BLEND_END = 0.55
const WHITE_FADE_START = 0.68

function smoothstep(value) {
  const t = THREE.MathUtils.clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

function localToWorld(model, point) {
  return model.localToWorld(point)
}

export function createEntranceTransition(modelInfo, camera, landingLookTarget) {
  if (
    !modelInfo?.model
    || !modelInfo.lightsLocalBounds
    || !modelInfo.portalLocalBounds
    || !landingLookTarget
  ) {
    throw new Error('The stadium model is missing bounds required for the entrance transition.')
  }
  const { model, lightsLocalBounds, portalLocalBounds } = modelInfo

  model.updateWorldMatrix(true, false)

  const lightsBounds = lightsLocalBounds.bounds
  const portalBounds = portalLocalBounds.bounds
  const tunnelX = lightsLocalBounds.center.x
  const cameraY = portalLocalBounds.center.y
  const mouthZ = lightsBounds.max.z
  const endpointZ = portalBounds.max.z + PORTAL_WALL_MARGIN

  const point = (z) => localToWorld(
    model,
    new THREE.Vector3(tunnelX, cameraY, z),
  )
  const pathPoints = [
    camera.position.clone(),
    point(mouthZ + APPROACH_DISTANCE),
    point(mouthZ),
    point(endpointZ),
  ]
  const portalCenter = localToWorld(model, portalLocalBounds.center.clone())
  const path = new THREE.CatmullRomCurve3(pathPoints, false, 'centripetal')

  const worldPathPoints = {
    landing: pathPoints[0].toArray(),
    approach: pathPoints[1].toArray(),
    mouth: pathPoints[2].toArray(),
    endpoint: pathPoints[3].toArray(),
    portalCenter: portalCenter.toArray(),
  }
  console.debug(
    '[entrance-transition] world path points',
    JSON.stringify(worldPathPoints),
  )

  return {
    update(progress) {
      const easedProgress = THREE.MathUtils.clamp(progress, 0, 1)
      const position = path.getPointAt(easedProgress)
      const lookAhead = path.getPointAt(
        Math.min(easedProgress + LOOK_AHEAD_PROGRESS, 1),
      )
      const portalBlend = smoothstep(
        (easedProgress - LOOK_AT_PORTAL_START) / (1 - LOOK_AT_PORTAL_START),
      )
      lookAhead.lerp(portalCenter, portalBlend)

      const landingBlend = smoothstep(
        easedProgress / LANDING_LOOK_BLEND_END,
      )
      const lookTarget = landingLookTarget.clone().lerp(
        lookAhead,
        landingBlend,
      )
      camera.position.copy(position)
      camera.lookAt(lookTarget)

      return smoothstep(
        (easedProgress - WHITE_FADE_START) / (1 - WHITE_FADE_START),
      )
    },
  }
}
