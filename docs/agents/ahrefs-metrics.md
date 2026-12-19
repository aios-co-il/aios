# Ahrefs keyword metrics

`supabase/functions/fetch-ahrefs-snapshot/keyword-metrics.ts` owns volume, keyword difficulty and CPC normalization for snapshot, tracked and enrichment writes (AIO-90). Finite numbers and decimal numeric text become numbers; unavailable metrics become null. Malformed or non-finite metrics, including overflowing decimal text, become null with a warning. A tracked keyword with absent volume keeps the existing zero fallback.

`snapshot/organic.test.ts` exercises provider numeric text at the persistence seam; `keyword-metrics.test.ts` covers the scalar rules.
