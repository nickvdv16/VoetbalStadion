# VoetbalStadion

An interactive Vue and Three.js experience that introduces the environmental impact of travel to football matches through "The Other Score".

## Development

```sh
npm install
npm run dev
```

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

This registry and navigation hook prepare the asset flow for future questions;
additional question screens and navigation are not currently implemented.

Run the focused asset-manager tests with:

```sh
npm test
```

## 3D Model Credits

- **Beetle/Fusca (Version 1)** by soujagah: [Sketchfab model](https://skfb.ly/6GFDP). Licensed under [Creative Commons Attribution 4.0](http://creativecommons.org/licenses/by/4.0/).
- **Earth - Globe** by GPTchatly: [Sketchfab model](https://skfb.ly/pMnr6). Licensed under [Creative Commons Attribution 4.0](http://creativecommons.org/licenses/by/4.0/).
