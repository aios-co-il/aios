# Facebook form mapping saves

`src/components/forms/facebook-form-mapping/useMappingMutations.ts` copies the mapping dictionary before preparing a save (AIO-90). A rejected database write leaves the existing query-cache settings untouched; successful saves retain their existing webhook subscription and invalidation flow.

`useMappingMutations.test.tsx` exercises a rejected persistence write through the real hook and query client; the section characterization records the resulting UI and calls.
