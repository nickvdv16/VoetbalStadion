import * as THREE from 'three'

const canvasWidth = 512
const maximumAnswer = 30000000
const slowestChargeDurationSeconds = 12
const fastestChargeDurationSeconds = 2
const fullChargeHoldSeconds = 1

function createChargingCanvas() {
  if (typeof document === 'undefined') {
    throw new Error('A browser canvas is required for the charging animation.')
  }
  return document.createElement('canvas')
}

export function createFifthQuestionChargingAnimation(
  display,
  {
    createCanvas = createChargingCanvas,
    initialAnswer = 0,
  } = {},
) {
  if (!display?.isMesh || !display.geometry?.attributes.position) {
    throw new Error('The iPhone display mesh is required for the charging animation.')
  }

  display.geometry.computeBoundingBox()
  const displayBounds = display.geometry.boundingBox
  const displaySize = displayBounds.getSize(new THREE.Vector3())
  if (displaySize.x <= 0 || displaySize.y <= 0) {
    throw new Error('The iPhone display has invalid dimensions.')
  }

  const canvas = createCanvas()
  const textureHeight = Math.round(canvasWidth * displaySize.y / displaySize.x)
  canvas.width = canvasWidth
  canvas.height = textureHeight
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('A 2D canvas context is required for the charging animation.')
  }

  let texture
  let geometry
  let material
  let overlay

  try {
    texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = false

    geometry = new THREE.PlaneGeometry(displaySize.x, displaySize.y)
    material = new THREE.MeshBasicMaterial({
      map: texture,
      toneMapped: false,
      depthWrite: false,
    })
    overlay = new THREE.Mesh(geometry, material)
    overlay.name = 'iphone-charging-display'
    overlay.position.set(
      displayBounds.min.x + displaySize.x / 2,
      displayBounds.min.y + displaySize.y / 2,
      displayBounds.max.z + 0.002,
    )
    overlay.renderOrder = display.renderOrder + 1

    let percentage = 0
    let chargeProgress = 0
    let chargeDurationSeconds = slowestChargeDurationSeconds
    let holdElapsedSeconds = 0
    let holdingAtFullCharge = false
    let paused = true
    let disposed = false

    function draw(nextPercentage) {
      const centerX = canvas.width / 2
      const centerY = canvas.height / 2
      const radius = canvas.width * 0.33
      const lineWidth = canvas.width * 0.045

      context.fillStyle = '#020502'
      context.fillRect(0, 0, canvas.width, canvas.height)

      context.beginPath()
      context.arc(centerX, centerY, radius, 0, Math.PI * 2)
      context.strokeStyle = '#203626'
      context.lineWidth = lineWidth
      context.lineCap = 'round'
      context.stroke()

      if (nextPercentage > 0) {
        context.beginPath()
        context.arc(
          centerX,
          centerY,
          radius,
          -Math.PI / 2,
          -Math.PI / 2 + (nextPercentage / 100) * Math.PI * 2,
        )
        context.strokeStyle = '#37e36b'
        context.lineWidth = lineWidth
        context.lineCap = 'round'
        context.stroke()
      }

      context.fillStyle = '#37e36b'
      context.font = `700 ${Math.round(canvas.width * 0.18)}px Arial, sans-serif`
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(`${nextPercentage}%`, centerX, centerY)
      texture.needsUpdate = true
    }

    function setAnswer(answer) {
      if (!Number.isFinite(answer)) {
        throw new TypeError('Charging estimate must be a finite number.')
      }

      const boundedAnswer = THREE.MathUtils.clamp(answer, 0, maximumAnswer)
      paused = boundedAnswer === 0
      if (!paused) {
        const answerProgress = boundedAnswer / maximumAnswer
        chargeDurationSeconds = slowestChargeDurationSeconds
          - answerProgress
            * (slowestChargeDurationSeconds - fastestChargeDurationSeconds)
      }
    }

    draw(percentage)
    display.add(overlay)
    setAnswer(initialAnswer)

    return {
      overlay,
      setAnswer,
      update(deltaSeconds) {
        if (disposed) return false
        if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
          throw new RangeError('Charging animation delta must be a non-negative number.')
        }
        if (paused || deltaSeconds === 0) return false

        let remainingSeconds = deltaSeconds
        while (remainingSeconds > 0) {
          if (holdingAtFullCharge) {
            const holdTimeLeft = fullChargeHoldSeconds - holdElapsedSeconds
            const holdTime = Math.min(remainingSeconds, holdTimeLeft)
            holdElapsedSeconds += holdTime
            remainingSeconds -= holdTime
            if (holdElapsedSeconds >= fullChargeHoldSeconds) {
              holdElapsedSeconds = 0
              holdingAtFullCharge = false
              chargeProgress = 0
              remainingSeconds = 0
            }
          } else {
            const chargeTimeLeft = (1 - chargeProgress) * chargeDurationSeconds
            const chargeTime = Math.min(remainingSeconds, chargeTimeLeft)
            chargeProgress = Math.min(1, chargeProgress + chargeTime / chargeDurationSeconds)
            remainingSeconds -= chargeTime
            if (chargeProgress >= 1) holdingAtFullCharge = true
          }
        }

        const nextPercentage = Math.floor(chargeProgress * 100)
        if (nextPercentage === percentage) return false

        percentage = nextPercentage
        draw(percentage)
        return true
      },
      dispose() {
        if (disposed) return
        disposed = true
        overlay.removeFromParent()
        geometry.dispose()
        material.dispose()
        texture.dispose()
        canvas.width = 0
        canvas.height = 0
      },
    }
  } catch (error) {
    overlay?.removeFromParent()
    geometry?.dispose()
    material?.dispose()
    texture?.dispose()
    canvas.width = 0
    canvas.height = 0
    throw error
  }
}
