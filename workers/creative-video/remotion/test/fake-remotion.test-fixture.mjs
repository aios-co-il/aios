// Stands in for @remotion/bundler and @remotion/renderer in the render-job characterization:
// it records what render-job.mjs asks for instead of bundling and rendering a film.
export async function bundle(options) {
  globalThis.renderJobCalls.push({ bundle: options });
  return "serve-url";
}

export async function getCompositions(serveUrl, options) {
  globalThis.renderJobCalls.push({ getCompositions: [serveUrl, options] });
  return [
    { id: "CarmenVideo", width: 1, height: 1, fps: 30, durationInFrames: 1 },
    { id: "WorkshopFilm", width: 1, height: 1, fps: 30, durationInFrames: 1 },
  ];
}

export async function renderMedia(options) {
  globalThis.renderJobCalls.push({ renderMedia: options });
}
