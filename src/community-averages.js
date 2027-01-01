export const COMMUNITY_AVERAGE_FIELDS = Object.freeze([
  'carTripsAroundTheWorld',
  'oneWayFlightsBrusselsToNewYork',
  'hotShowers',
  'trees',
  'fullSmartphoneCharges',
])

const primusScriptLoads = new Map()

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validateAverages(averages) {
  if (!isRecord(averages)) return null

  const validatedAverages = {}
  for (const field of COMMUNITY_AVERAGE_FIELDS) {
    const value = averages[field]
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return null
    }
    validatedAverages[field] = value
  }

  return validatedAverages
}

export function validateCommunityAveragesMessage(message) {
  if (!isRecord(message) || message.type !== 'community-averages') return null
  return validateAverages(message.averages)
}

function extractResultsAverages(results) {
  if (!isRecord(results)) return null

  const averages = {}
  for (const field of COMMUNITY_AVERAGE_FIELDS) {
    const value = results[field]?.averageValue
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return null
    }
    averages[field] = value
  }

  return averages
}

export function createCommunityAverageSync({
  onUpdate = () => {},
  onError = () => {},
} = {}) {
  let disposed = false
  let websocketRevision = 0
  let refreshRevision = 0

  function applyMessage(message) {
    if (disposed) return false

    const averages = validateCommunityAveragesMessage(message)
    if (!averages) return false

    websocketRevision += 1
    onUpdate(averages)
    return true
  }

  async function refresh(fetchResults, submissionId) {
    if (
      disposed
      || typeof fetchResults !== 'function'
      || typeof submissionId !== 'string'
      || submissionId.length === 0
    ) {
      return false
    }

    const startingWebsocketRevision = websocketRevision
    const currentRefreshRevision = ++refreshRevision
    let results
    try {
      results = await fetchResults(submissionId)
    } catch (error) {
      if (!disposed && currentRefreshRevision === refreshRevision) onError(error)
      return false
    }

    if (
      disposed
      || currentRefreshRevision !== refreshRevision
      || startingWebsocketRevision !== websocketRevision
    ) {
      return false
    }

    const averages = extractResultsAverages(results)
    if (!averages) {
      onError(new TypeError('The refreshed results do not contain valid community averages.'))
      return false
    }

    onUpdate(averages)
    return true
  }

  function dispose() {
    if (disposed) return
    disposed = true
    refreshRevision += 1
  }

  return { applyMessage, refresh, dispose }
}

export function createCommunityRefreshHandler({
  getSubmissionId,
  fetchResults,
  sync,
  isActive = () => true,
} = {}) {
  let waitingForSubmissionId = false

  function refresh(submissionId = getSubmissionId()) {
    if (!isActive()) return Promise.resolve(false)
    if (typeof submissionId !== 'string' || submissionId.length === 0) {
      waitingForSubmissionId = true
      return Promise.resolve(false)
    }

    waitingForSubmissionId = false
    return sync.refresh(fetchResults, submissionId)
  }

  function onSubmissionIdAvailable(submissionId) {
    if (!waitingForSubmissionId || !submissionId || !isActive()) {
      return Promise.resolve(false)
    }
    return refresh(submissionId)
  }

  return {
    onOpen: refresh,
    onSubmissionIdAvailable,
  }
}

export function loadPrimusClient(scriptUrl, {
  documentRef = globalThis.document,
} = {}) {
  if (!documentRef?.head || typeof documentRef.createElement !== 'function') {
    return Promise.reject(new Error('A browser document is required to load the Primus client.'))
  }

  const existingClient = documentRef.defaultView?.Primus
  if (typeof existingClient === 'function') return Promise.resolve(existingClient)

  const existingLoad = primusScriptLoads.get(scriptUrl)
  if (existingLoad) return existingLoad

  const scriptLoad = new Promise((resolve, reject) => {
    const script = documentRef.createElement('script')
    script.async = true
    script.src = scriptUrl

    script.onload = () => {
      const Primus = documentRef.defaultView?.Primus
      if (typeof Primus !== 'function') {
        script.remove()
        reject(new Error('The Primus client script did not expose a Primus constructor.'))
        return
      }
      resolve(Primus)
    }

    script.onerror = () => {
      script.remove()
      reject(new Error(`Unable to load the Primus client script: ${scriptUrl}`))
    }

    documentRef.head.appendChild(script)
  })

  primusScriptLoads.set(scriptUrl, scriptLoad)
  scriptLoad.catch(() => {
    if (primusScriptLoads.get(scriptUrl) === scriptLoad) {
      primusScriptLoads.delete(scriptUrl)
    }
  })
  return scriptLoad
}

function getPrimusScriptUrl(baseUrl) {
  if (typeof baseUrl !== 'string' || baseUrl.trim() === '') {
    throw new Error('VITE_API_URL is not configured.')
  }

  const url = new URL(baseUrl)
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new TypeError('VITE_API_URL must use HTTP or HTTPS.')
  }
  url.pathname = '/primus/primus.js'
  url.search = ''
  url.hash = ''
  return url.href
}

export function createCommunityAveragesConnection({
  baseUrl,
  loadClient = loadPrimusClient,
  onMessage = () => {},
  onOpen = () => {},
  onError = () => {},
} = {}) {
  let disposed = false
  let client
  let listeners = []

  function reportError(error) {
    if (!disposed) onError(error)
  }

  function closeClient() {
    if (!client) return

    const activeClient = client
    client = undefined
    for (const [event, listener] of listeners) {
      if (typeof activeClient.removeListener === 'function') {
        activeClient.removeListener(event, listener)
      } else if (typeof activeClient.off === 'function') {
        activeClient.off(event, listener)
      }
    }
    listeners = []

    if (typeof activeClient.destroy === 'function') {
      activeClient.destroy()
    } else if (typeof activeClient.end === 'function') {
      activeClient.end()
    } else {
      reportError(new TypeError('The Primus client cannot be closed.'))
    }
  }

  const ready = Promise.resolve()
    .then(() => loadClient(getPrimusScriptUrl(baseUrl)))
    .then((Primus) => {
      if (disposed) return undefined
      if (typeof Primus !== 'function') {
        throw new TypeError('The Primus client constructor is unavailable.')
      }

      const connection = new Primus(baseUrl)
      if (disposed) {
        if (typeof connection.destroy === 'function') connection.destroy()
        else connection.end?.()
        return undefined
      }

      client = connection
      const handlers = [
        ['data', (message) => onMessage(message)],
        ['open', () => onOpen()],
        ['error', (error) => reportError(error)],
      ]
      handlers.forEach(([event, listener]) => {
        client.on(event, listener)
        listeners.push([event, listener])
      })
      return client
    })
    .catch((error) => {
      reportError(error)
      return undefined
    })

  return {
    ready,
    dispose() {
      if (disposed) return
      disposed = true
      closeClient()
    },
  }
}
