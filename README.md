# VoetbalStadion

An interactive Vue and Three.js experience that introduces the environmental impact of travel to football matches through "The Other Score".

## Development

```sh
npm install
npm run dev
```

### Running with the quiz backend

Start the backend separately and make sure it listens at `http://localhost:3000`.
Configure the frontend API origin by copying `.env.example` to `.env.local`:

```sh
cp .env.example .env.local
npm run dev
```

In PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`. Vite
loads `VITE_API_URL` from the local environment file; restart the dev server
after changing it. The API URL is public browser configuration and must not
contain secrets.

The backend must allow the frontend's origin through CORS (typically
`http://localhost:5173`, or the alternate port Vite reports), including `GET`
and `POST` requests with the JSON `Content-Type` header and their `OPTIONS`
preflight. Configure this in the backend project; this frontend does not change
backend CORS settings.

The frontend sends one submission after the last quiz question and then loads
results using the returned submission ID. If a submission request fails due to
a network problem, the backend might already have stored it before the
connection was lost. Retrying that failed submission is manual and may create a
duplicate; the current API contract has no idempotency key to prevent this.
When the submission response succeeds but results loading fails, the frontend
retries only the results request with the existing submission ID.

## Production build

```sh
npm run build
npm run preview
```

## Registering question assets

Question assets are declared in `src/three/question-asset-registry.js`. Add an
asset descriptor with its stable ID and public URL, associate its ID with the
question, and add the question ID to `QUESTION_ORDER`. The introduction
preloads the first ordered question during browser idle time. Future shared
question navigation should call `preloadNextQuestionAssets(currentQuestionId)`
to warm only the next question.

Question components should acquire their registered assets with
`acquireQuestionAssets(questionId)` and release the returned lease when their
scene is disposed. The asset manager clones GLTF scene hierarchies while
retaining shared geometry, materials, and textures in its cache; scenes must
not dispose those shared resources themselves. The manager evicts cached
resources after both preload pins and active scene leases are released.

## Registering questions and using shared state

The question asset registry is also the source of question order. To add a
question, register its stable ID and asset IDs in `src/three/question-asset-registry.js`,
append the ID to `QUESTION_ORDER`, and map that ID to its Vue component in
`src/App.vue`. Questions with no external 3D requirements can use procedural
scene geometry and should use an empty
`assetIds` array. The shared question flow uses this order for Next navigation
and calls `preloadNextQuestionAssets(currentQuestionId)` when each question is
entered, so only the next question's assets are warmed.

Question components receive their stable ID and initial answer and emit a
`submit` event with the numeric answer. They should not choose the destination
question or create a separate answer store. The app-lifetime flow stores
submitted answers in memory by question ID and retains them when components
unmount; answers are not persisted between page loads. Question 2 uses the
same flow and preloads its registered scene assets while question 1 is
displayed.

Run the focused asset-manager tests with:

```sh
npm test
```

## 3D Model Credits

- **Beetle/Fusca (Version 1)** by soujagah: [Sketchfab model](https://skfb.ly/6GFDP). Licensed under [Creative Commons Attribution 4.0](http://creativecommons.org/licenses/by/4.0/).
- **Earth - Globe** by GPTchatly: [Sketchfab model](https://skfb.ly/pMnr6). Licensed under [Creative Commons Attribution 4.0](http://creativecommons.org/licenses/by/4.0/).
- **Atomium** by Viddalm: [Sketchfab model](https://sketchfab.com/3d-models/atomium-333d8073ebe949909428c0b9cef02425). Licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Use of the Atomium image also requires prior authorization from [Atomium ASBL](https://atomium.be/copyright?lang=en); the uploader's license does not establish that separate permission.
- **Statue Of Liberty** by Gravity Jack: [Sketchfab model](https://sketchfab.com/3d-models/statue-of-liberty-84094e8d5e724b5c882cf576ca12e44e). Licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Low Poly Boeing 787 Dreamliner** by Mauro3D: [Sketchfab model](https://sketchfab.com/3d-models/low-poly-boeing-787-dreamliner-50baa323fabd49a6b861096cb88e5c25). Licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Bathroom Shower** by The Motion Tree: [Sketchfab model](https://sketchfab.com/3d-models/bathroom-shower-5c83e56b60c74d27974009672b9c3fc9). Licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).

Model positioning and scaling are performed in the scene. Any changes to the
model files themselves must be identified as required by their licenses. Do
not publicly distribute the Atomium model until the required written
authorization has been obtained.
