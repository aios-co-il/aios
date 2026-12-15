// Module hooks for the render-job characterization: @remotion/bundler and
// @remotion/renderer resolve to fake-remotion.test-fixture.mjs.
const FAKE = new URL("./fake-remotion.test-fixture.mjs", import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "@remotion/bundler" || specifier === "@remotion/renderer") {
    return { url: FAKE, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
