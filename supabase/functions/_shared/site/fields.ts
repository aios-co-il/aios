/**
 * The building blocks of site content (docs/site-cms-plan.md §3.2).
 *
 * A field describes one editable value. A section type, a post, the theme and the chrome are
 * groups of fields, and that one tree checks content (`parse.ts`), tells the editing screen
 * which control to draw and tells Claude what a document holds.
 *
 * The tree is plain data and this folder imports nothing from outside itself: edge code imports
 * Zod as `npm:zod@3`, the app as `zod`, and the site app runs Zod 4, so a Zod schema could not
 * be one file for all three.
 */

interface FieldBase {
  /** What the editing screen calls the field. */
  label: string;
  /** An optional field may be missing from its group. */
  optional: boolean;
}

export interface TextField extends FieldBase {
  kind: "text";
  min: number;
  max: number;
  /** A multiline text keeps its line breaks; a single-line one may hold none. */
  multiline: boolean;
}

export interface MarkdownField extends FieldBase {
  kind: "markdown";
  max: number;
}

/** A lowercase id: a section's anchor, a module key, a category key. */
export interface SlugField extends FieldBase {
  kind: "slug";
}

/** An https address, a path on the site or an anchor on the page. */
export interface HrefField extends FieldBase {
  kind: "href";
}

/** A file shipped with the site or an object in the `site-media` bucket. */
export interface MediaField extends FieldBase {
  kind: "media";
  accepts: "image" | "video";
}

/** A `#RRGGBB` color. */
export interface ColorField extends FieldBase {
  kind: "color";
}

export interface ToggleField extends FieldBase {
  kind: "toggle";
}

export interface NumberField extends FieldBase {
  kind: "number";
  min: number;
  max: number;
  step: number;
}

export interface ChoiceOption<V extends string> {
  value: V;
  label: string;
}

export interface ChoiceField<V extends string = string> extends FieldBase {
  kind: "choice";
  options: ReadonlyArray<ChoiceOption<V>>;
}

export interface ListField<I extends Field = Field> extends FieldBase {
  kind: "list";
  item: I;
  min: number;
  max: number;
}

export interface GroupField<S extends Shape = Shape> extends FieldBase {
  kind: "group";
  fields: S;
}

/** One of several groups; the value names its group under the `tag` key. */
export interface VariantsField<
  T extends string = string,
  V extends VariantGroups = VariantGroups,
> extends FieldBase {
  kind: "variants";
  tag: T;
  variants: V;
}

export type Field =
  | TextField
  | MarkdownField
  | SlugField
  | HrefField
  | MediaField
  | ColorField
  | ToggleField
  | NumberField
  | ChoiceField
  | ListField
  | GroupField
  | VariantsField;

export type Shape = Record<string, Field>;

export type VariantGroups = Record<string, GroupField>;

type GroupValue<S extends Shape> = {
  [K in keyof S as S[K] extends { optional: true } ? never : K]: ValueOf<S[K]>;
} & {
  [K in keyof S as S[K] extends { optional: true } ? K : never]?: ValueOf<S[K]>;
};

type VariantValue<T extends string, V extends VariantGroups> = {
  [K in keyof V]: Record<T, K> & ValueOf<V[K]>;
}[keyof V];

/** The content a field holds. */
export type ValueOf<F extends Field> = F extends
  TextField | MarkdownField | SlugField | HrefField | MediaField | ColorField
  ? string
  : F extends ToggleField
    ? boolean
    : F extends NumberField
      ? number
      : F extends ChoiceField<infer V>
        ? V
        : F extends ListField<infer I extends Field>
          ? Array<ValueOf<I>>
          : F extends GroupField<infer S extends Shape>
            ? GroupValue<S>
            : F extends VariantsField<
                  infer T extends string,
                  infer V extends VariantGroups
                >
              ? VariantValue<T, V>
              : never;
