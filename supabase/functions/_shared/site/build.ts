/** Constructors for the fields in `fields.ts`; section types are written with these. */
import type {
  ChoiceField,
  ChoiceOption,
  ColorField,
  Field,
  GroupField,
  HrefField,
  ListField,
  MarkdownField,
  MediaField,
  NumberField,
  Shape,
  SlugField,
  TextField,
  ToggleField,
  VariantGroups,
  VariantsField,
} from "./fields.ts";

/** A field its group must hold. */
type Mandatory<F extends Field> = F & { optional: false };

/** A field its group may leave out. */
type Optional<F extends Field> = Omit<F, "optional"> & { optional: true };

/** One line of text, such as a title or a button label. */
export function text(label: string, max = 160): Mandatory<TextField> {
  return {
    kind: "text",
    label,
    optional: false,
    min: 1,
    max,
    multiline: false,
  };
}

/** One line of text that may be empty, such as the alt of a decorative image. */
export function blankableText(label: string, max = 160): Mandatory<TextField> {
  return { ...text(label, max), min: 0 };
}

/** A paragraph. */
export function longText(label: string, max = 1200): Mandatory<TextField> {
  return { ...text(label, max), multiline: true };
}

/** An article body in Markdown. */
export function markdown(label: string, max = 20000): Mandatory<MarkdownField> {
  return { kind: "markdown", label, optional: false, max };
}

/** A lowercase id. */
export function slug(label: string): Mandatory<SlugField> {
  return { kind: "slug", label, optional: false };
}

/** A link target. */
export function href(label: string): Mandatory<HrefField> {
  return { kind: "href", label, optional: false };
}

/** An image file. */
export function imageFile(label: string): Mandatory<MediaField> {
  return { kind: "media", label, optional: false, accepts: "image" };
}

/** A video file. */
export function videoFile(label: string): Mandatory<MediaField> {
  return { kind: "media", label, optional: false, accepts: "video" };
}

/** A color. */
export function color(label: string): Mandatory<ColorField> {
  return { kind: "color", label, optional: false };
}

/** An on/off switch. */
export function toggle(label: string): Mandatory<ToggleField> {
  return { kind: "toggle", label, optional: false };
}

/** A number inside a range, in steps of `step`. */
export function numberIn(
  label: string,
  range: { min: number; max: number; step: number },
): Mandatory<NumberField> {
  return { kind: "number", label, optional: false, ...range };
}

/** One value out of a fixed set. */
export function choice<const V extends string>(
  label: string,
  options: ReadonlyArray<ChoiceOption<V>>,
): Mandatory<ChoiceField<V>> {
  return { kind: "choice", label, optional: false, options };
}

/** A list of `item`, holding between `min` and `max` entries. */
export function list<I extends Field>(
  label: string,
  item: I,
  size: { min?: number; max?: number } = {},
): Mandatory<ListField<I>> {
  return {
    kind: "list",
    label,
    optional: false,
    item,
    min: size.min ?? 0,
    max: size.max ?? 24,
  };
}

/** Several fields edited together. */
export function group<S extends Shape>(
  label: string,
  fields: S,
): Mandatory<GroupField<S>> {
  return { kind: "group", label, optional: false, fields };
}

/** One of several groups, told apart by the value under `tag`. */
export function variants<T extends string, V extends VariantGroups>(
  label: string,
  tag: T,
  groups: V,
): Mandatory<VariantsField<T, V>> {
  return { kind: "variants", label, optional: false, tag, variants: groups };
}

/** The same field, allowed to be missing from its group. */
export function optional<F extends Field>(field: F): Optional<F> {
  return { ...field, optional: true };
}
