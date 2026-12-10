import * as THREE from 'three'

export function createFirstQuestionLighting(scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#d9dbd6', 1.5))

  const key = new THREE.DirectionalLight('#ffffff', 2.1)
  key.position.set(-4.5, 7, 6)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.left = -5
  key.shadow.camera.right = 5
  key.shadow.camera.top = 5
  key.shadow.camera.bottom = -5
  key.shadow.camera.near = 0.1
  key.shadow.camera.far = 25
  key.shadow.bias = -0.00015
  key.shadow.radius = 4
  scene.add(key)

  const fill = new THREE.DirectionalLight('#e9ebe7', 0.8)
  fill.position.set(5, 2, -4)
  scene.add(fill)
}
