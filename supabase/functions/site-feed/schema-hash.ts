/**
 * The hash of the section schemas in `_shared/site/`, as landing-pages' site app computes it over
 * its copy. site-feed returns it so the site can tell when its copy is behind. The edge bundle
 * holds no source files to hash at run time, so it is written here, and schema-hash.test.ts fails
 * with the new value when the folder changes.
 */
export const SITE_SCHEMA_HASH =
  "d4f50182b35ce8af3c7aa722b362d648035e8f6c1c2955b4a5fcfc89c956094a";
