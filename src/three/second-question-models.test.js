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

test('models are balanced around a clear route and the airplane faces New York', () => {
  const assets = createAssets()
  const models = createSecondQuestionModels(assets)
  const tangent = models.curve.getTangentAt(0.5).normalize()
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(models.airplane.quaternion)
  const statueFront = new THREE.Vector3(0, 0, -1).applyQuaternion(models.statue.quaternion)

  assert.ok(models.atomium.position.x < 0)
  assert.ok(models.statue.position.x > 0)
  assert.ok(models.statue.position.x - models.atomium.position.x >= 12)
  assert.ok(models.airplane.position.x > models.atomium.position.x)
  assert.ok(models.airplane.position.x < models.statue.position.x)
  assert.ok(forward.distanceTo(tangent) < 1e-6)
  assert.ok(Math.abs(models.atomiumBounds.min.y) < 1e-6)
  assert.ok(models.atomiumBounds.getSize(new THREE.Vector3()).y > models.atomiumBounds.getSize(new THREE.Vector3()).x)
  assert.ok(Math.abs(models.statueBounds.min.y) < 1e-6)
  assert.ok(Math.abs(models.statue.rotation.y - Math.PI) < 1e-6)
  assert.ok(statueFront.z > 0.99)
  assert.ok(models.curve.getTangentAt(0).y < 0.7)
  assert.ok(models.curve.getPointAt(0.5).y > models.statueBounds.max.y)
  assert.ok(models.curve.v0.x > models.atomiumBounds.max.x)
  assert.ok(models.curve.v2.x < models.statueBounds.min.x)
  assert.ok(models.bounds.max.x >= models.statueBounds.max.x)
  assert.equal(
    models.atomium.children[0].children[0].material,
    assets.atomium.children[0].material,
  )

  for (let index = 0; index <= 20; index += 1) {
    const point = models.curve.getPointAt(index / 20)
    assert.ok(point.x > models.atomiumBounds.max.x)
    assert.ok(point.x < models.statueBounds.min.x)
  }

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
