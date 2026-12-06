/**
 * The hash of the section schemas in `_shared/site/`, as landing-pages' site app computes it over
 * its copy. site-feed returns it so the site can tell when its copy is behind. The edge bundle
 * holds no source files to hash at run time, so it is written here, and schema-hash.test.ts fails
 * with the new value when the folder changes.
 */
export const SITE_SCHEMA_HASH =
  "4d002c4c7c4fc75362c1c65dfe41f18e06ca81340e7cc08e2575bf5606b04d56";
