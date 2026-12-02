<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const viewport = ref(null)
const characterType = ref('male')
const shirtColor = ref('#d62828')

let scene
let camera
let renderer
let controls
let character
let resizeObserver
let animationFrame

function createCharacter(type, color) {
  const group = new THREE.Group()
  const isFemale = type === 'female'
  const skin = new THREE.MeshStandardMaterial({ color: '#c98e68', roughness: 0.8 })
  const shirt = new THREE.MeshStandardMaterial({ color, roughness: 0.75 })
  const trousers = new THREE.MeshStandardMaterial({ color: '#26354a', roughness: 0.85 })
  const shoes = new THREE.MeshStandardMaterial({ color: '#202124', roughness: 0.8 })
  const hair = new THREE.MeshStandardMaterial({ color: '#38271f', roughness: 0.9 })
  const eyes = new THREE.MeshStandardMaterial({ color: '#252525', roughness: 0.8 })

  function addMesh(geometry, material, x, y, z, rotationZ = 0, scale) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.rotation.z = rotationZ
    if (scale) mesh.scale.set(...scale)
    if (material === shirt) mesh.userData.isShirt = true
    group.add(mesh)
    return mesh
  }

  const shoulderRadius = isFemale ? 0.38 : 0.46
  const waistRadius = isFemale ? 0.34 : 0.37

  addMesh(new THREE.CylinderGeometry(shoulderRadius, waistRadius, 0.9, 24), shirt, 0, 1.82, 0)
  addMesh(new THREE.CylinderGeometry(0.12, 0.13, 0.2, 16), skin, 0, 2.37, 0)
  addMesh(new THREE.SphereGeometry(0.29, 24, 20), skin, 0, 2.72, 0)

  addMesh(
    new THREE.SphereGeometry(0.3, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    hair,
    0,
    2.79,
    -0.015,
  )

  if (isFemale) {
    for (const side of [-1, 1]) {
      addMesh(new THREE.CylinderGeometry(0.1, 0.085, 0.52, 12), hair, side * 0.24, 2.54, -0.015)
    }
  }

  for (const side of [-1, 1]) {
    addMesh(new THREE.SphereGeometry(0.035, 12, 10), eyes, side * 0.105, 2.74, 0.27)

    const armAngle = side * -0.35
    addMesh(
      new THREE.CylinderGeometry(0.145, 0.12, 0.48, 16),
      shirt,
      side * 0.53,
      2.02,
      0,
      armAngle,
    )
    addMesh(
      new THREE.CylinderGeometry(0.105, 0.085, 0.49, 16),
      skin,
      side * 0.68,
      1.57,
      0,
      armAngle,
    )
    addMesh(new THREE.SphereGeometry(0.1, 12, 10), skin, side * 0.82, 1.33, 0)

    addMesh(
      new THREE.CylinderGeometry(0.18, 0.15, 0.85, 16),
      trousers,
      side * 0.19,
      0.58,
      0,
      0,
      [isFemale ? 1.08 : 1, 1, 1],
    )
    addMesh(new THREE.SphereGeometry(0.17, 16, 12), shoes, side * 0.19, 0.12, 0.08, 0, [1, 0.55, 1.5])
  }

  return group
}

function disposeObject(object) {
  object.traverse((child) => {
    if (!child.isMesh) return
    child.geometry.dispose()
    if (Array.isArray(child.material)) {
      child.material.forEach((material) => material.dispose())
    } else {
      child.material.dispose()
    }
  })
}

function updateSize() {
  if (!viewport.value || !renderer || !camera) return
  const { clientWidth, clientHeight } = viewport.value
  if (!clientWidth || !clientHeight) return
  camera.aspect = clientWidth / clientHeight
  camera.updateProjectionMatrix()
  renderer.setSize(clientWidth, clientHeight)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
}

function animate() {
  animationFrame = requestAnimationFrame(animate)
  controls.update()
  renderer.render(scene, camera)
}

function updateCharacter() {
  if (!scene) return
  if (character) {
    scene.remove(character)
    disposeObject(character)
  }
  character = createCharacter(characterType.value, shirtColor.value)
  scene.add(character)
}

watch(characterType, updateCharacter)
watch(shirtColor, (color) => {
  character?.traverse((child) => {
    if (child.isMesh && child.userData.isShirt) child.material.color.set(color)
  })
})

onMounted(() => {
  scene = new THREE.Scene()
  scene.background = new THREE.Color('#f5f6f8')

  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
  camera.position.set(4, 3.2, 5)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  viewport.value.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.target.set(0, 1.5, 0)
  controls.enableDamping = true
  controls.minDistance = 2.8
  controls.maxDistance = 8

  scene.add(new THREE.HemisphereLight('#ffffff', '#9ca3af', 2))
  const keyLight = new THREE.DirectionalLight('#ffffff', 2.5)
  keyLight.position.set(3, 6, 4)
  scene.add(keyLight)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 1 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.01
  scene.add(floor)

  updateCharacter()
  resizeObserver = new ResizeObserver(updateSize)
  resizeObserver.observe(viewport.value)
  updateSize()
  animate()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrame)
  resizeObserver?.disconnect()
  controls?.dispose()
  if (scene) disposeObject(scene)
  renderer?.dispose()
  renderer?.domElement.remove()
})
</script>

<template>
  <main class="page">
    <header class="page-header">
      <p class="eyebrow">Match day, your way</p>
      <h1>Supporter customizer</h1>
      <p class="intro">Choose your supporter and kit. Drag to turn them around.</p>
    </header>

    <section class="customizer" aria-label="Supporter customization">
      <div ref="viewport" class="viewer" aria-label="Interactive 3D supporter preview"></div>

      <form class="controls" @submit.prevent>
        <fieldset>
          <legend>Character</legend>
          <div class="character-options">
            <label class="option">
              <input v-model="characterType" type="radio" name="character" value="male" />
              <span>Male</span>
            </label>
            <label class="option">
              <input v-model="characterType" type="radio" name="character" value="female" />
              <span>Female</span>
            </label>
          </div>
        </fieldset>

        <label class="color-control" for="shirt-color">
          <span>
            <strong>T-shirt color</strong>
            <small>Choose your team's colors</small>
          </span>
          <input id="shirt-color" v-model="shirtColor" type="color" aria-label="T-shirt color" />
        </label>
      </form>
    </section>
  </main>
</template>
