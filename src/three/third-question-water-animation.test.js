import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createThirdQuestionWaterAnimation } from './third-question-water-animation.js'

function getDropPosition(animation, index) {
  const matrix = new THREE.Matrix4()
  const position = new THREE.Vector3()
  animation.mesh.getMatrixAt(index, matrix)
  matrix.decompose(position, new THREE.Quaternion(), new THREE.Vector3())
  return position
}

test('water droplets follow vertical streams and reset at the shower tray', () => {
  const emitters = [
    new THREE.Vector3(-0.2, 3, 0.1),
    new THREE.Vector3(0.2, 3, 0.1),
  ]
  const animation = createThirdQuestionWaterAnimation(emitters, 0, {
    dropsPerStream: 2,
    fallSpeed: 1.5,
  })

  assert.equal(animation.streamCount, 2)
  assert.equal(animation.dropCount, 4)
  const start = getDropPosition(animation, 0)
  assert.ok(Math.abs(start.x - emitters[0].x) < 1e-6)
  assert.ok(Math.abs(start.z - emitters[0].z) < 1e-6)

  animation.update(0.5)
  const falling = getDropPosition(animation, 0)
  assert.ok(Math.abs(falling.y - (start.y - 0.75)) < 1e-6)
  assert.ok(Math.abs(falling.x - start.x) < 1e-6)
  assert.ok(Math.abs(falling.z - start.z) < 1e-6)

  const travelDistance = start.y - (0 + 0.018 + 0.045)
  animation.update(travelDistance / 1.5 - 0.5)
  const reset = getDropPosition(animation, 0)
  assert.ok(Math.abs(reset.y - start.y) < 1e-6)
  assert.ok(Math.abs(reset.x - start.x) < 1e-6)

  animation.dispose()
})

test('water animation owns and disposes its particle resources exactly once', () => {
  const animation = createThirdQuestionWaterAnimation(
    [new THREE.Vector3(0, 2, 0)],
    0,
  )
  assert.equal(animation.dropCount, 6)
  let geometryDisposals = 0
  let materialDisposals = 0
  animation.mesh.geometry.dispose = () => {
    geometryDisposals += 1
  }
  animation.mesh.material.dispose = () => {
    materialDisposals += 1
  }

  animation.dispose()
  animation.dispose()
  animation.update(1)

  assert.equal(geometryDisposals, 1)
  assert.equal(materialDisposals, 1)
})

test('water animation rejects invalid emitters and tray placement', () => {
  assert.throws(
    () => createThirdQuestionWaterAnimation([], 0),
    /At least one showerhead emitter point/,
  )
  assert.throws(
    () => createThirdQuestionWaterAnimation([new THREE.Vector3(0, 0, 0)], 0),
    /must be above the shower tray/,
  )
})
