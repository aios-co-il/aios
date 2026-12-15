/**
 * The hash of the section schemas in `_shared/site/`, as landing-pages' site app computes it over
 * its copy. site-feed returns it so the site can tell when its copy is behind. The edge bundle
 * holds no source files to hash at run time, so it is written here, and schema-hash.test.ts fails
 * with the new value when the folder changes.
 */
export const SITE_SCHEMA_HASH =
  "24ee4c3958d0af7bde76846b821341024a6b4f34be4ffab2b009dd5437f630c1";
