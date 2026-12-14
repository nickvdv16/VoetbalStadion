import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createSecondQuestionModels } from './second-question-models.js'

function createAsset(name, size, color) {
  const root = new THREE.Group()
  root.name = name
  root.add(new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color }),
  ))
  return root
}

function createAssets() {
  const atomium = createAsset('atomium-asset', [1.1, 3.2, 1.3], '#b74433')
  atomium.rotation.x = Math.PI / 2

  return {
    atomium,
    'statue-of-liberty': createAsset('statue-asset', [1.1, 3.4, 1.1], '#397a62'),
    airplane: createAsset('airplane-asset', [1.7, 0.5, 2.1], '#4265ad'),
  }
}

function distanceToBox(point, box) {
  const closestPoint = point.clone().clamp(box.min, box.max)
  return closestPoint.distanceTo(point)
}

test('models are larger, grounded and oriented while the route clears both landmarks', () => {
  const assets = createAssets()
  const models = createSecondQuestionModels(assets)
  const atomiumSize = models.atomiumBounds.getSize(new THREE.Vector3())
  const statueSize = models.statueBounds.getSize(new THREE.Vector3())
  const airplaneSize = new THREE.Box3().setFromObject(models.airplane).getSize(new THREE.Vector3())
  const statueFront = new THREE.Vector3(0, 0, -1).applyQuaternion(models.statue.quaternion)
  const outboundStart = models.flightPath.outboundCurve.v0
  const outboundEnd = models.flightPath.outboundCurve.v3
  const outboundMidpoint = models.flightPath.outboundCurve.getPoint(0.5)
  const expectedPeakY = Math.max(models.atomiumBounds.max.y, models.statueBounds.max.y)
    + models.airplaneRadius
    + 1

  assert.ok(Math.max(atomiumSize.x, atomiumSize.y, atomiumSize.z) > 3.79)
  assert.ok(Math.max(statueSize.x, statueSize.y, statueSize.z) > 4.19)
  assert.ok(Math.max(airplaneSize.x, airplaneSize.y, airplaneSize.z) > 1.89)
  assert.ok(models.statue.position.x - models.atomium.position.x >= 14)
  assert.ok(Math.abs(models.atomiumBounds.min.y) < 1e-6)
  assert.ok(Math.abs(models.statueBounds.min.y) < 1e-6)
  assert.ok(atomiumSize.y > atomiumSize.x)
  assert.ok(Math.abs(models.statue.rotation.y - Math.PI) < 1e-6)
  assert.ok(statueFront.z > 0.99)
  assert.ok(Math.abs(
    models.airplane.position.y
      - models.curve.getPointAt(0).y
      - models.airplanePathOffsetY,
  ) < 1e-6)
  assert.ok(outboundEnd.x - outboundStart.x > 9)
  assert.ok(outboundStart.y < expectedPeakY)
  assert.ok(outboundEnd.y < expectedPeakY)
  assert.ok(Math.abs(outboundMidpoint.y - expectedPeakY) < 1e-6)
  assert.ok(Math.abs(
    models.flightPath.outboundCurve.v1.y - models.flightPath.outboundCurve.v2.y,
  ) < 1e-6)
  assert.ok(models.flightPath.outboundCurve.getTangentAt(0).y > 0)
  assert.ok(models.flightPath.outboundCurve.getTangentAt(1).y < 0)
  assert.ok(models.flightPath.returnCurve.getTangentAt(0).y > 0)
  assert.ok(models.flightPath.returnCurve.getTangentAt(1).y < 0)
  assert.ok(outboundStart.x - models.atomiumBounds.max.x < 1)
  assert.ok(models.statueBounds.min.x - outboundEnd.x < 1)

  let previousOutboundX = -Infinity
  for (let index = 0; index <= 100; index += 1) {
    const currentX = models.flightPath.outboundCurve.getPoint(index / 100).x
    assert.ok(currentX > previousOutboundX)
    previousOutboundX = currentX
  }

  for (let index = 0; index <= 1000; index += 1) {
    const point = models.curve.getPointAt(index / 1000)
    point.y += models.airplanePathOffsetY
    assert.ok(distanceToBox(point, models.atomiumBounds) > models.airplaneRadius + 0.15)
    assert.ok(distanceToBox(point, models.statueBounds) > models.airplaneRadius + 0.15)
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        for (const z of [-1, 1]) {
          assert.ok(models.bounds.containsPoint(point.clone().add(new THREE.Vector3(
            x * models.airplaneRadius,
            y * models.airplaneRadius,
            z * models.airplaneRadius,
          ))))
        }
      }
    }
  }

  assert.equal(
    models.atomium.children[0].children[0].material,
    assets.atomium.children[0].material,
  )

  models.dispose()
})

test('scene cleanup disposes its dashed path but not shared model resources', () => {
  const assets = createAssets()
  const sharedResources = []
  for (const asset of Object.values(assets)) {
    asset.traverse((object) => {
      if (!object.isMesh) return
      sharedResources.push(object.geometry, object.material)
    })
  }
  let sharedDisposals = 0
  sharedResources.forEach((resource) => {
    resource.dispose = () => {
      sharedDisposals += 1
    }
  })

  const models = createSecondQuestionModels(assets)
  const dashMesh = models.flightPath.root.children[0]
  let ownedGeometryDisposals = 0
  dashMesh.geometry.dispose = () => {
    ownedGeometryDisposals += 1
  }

  models.dispose()
  models.dispose()

  assert.equal(ownedGeometryDisposals, 1)
  assert.equal(sharedDisposals, 0)
  assert.equal(models.root.children.length, 0)
})
