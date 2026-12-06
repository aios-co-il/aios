import { useState } from "react";
import type { Field, VariantsField } from "@functions/_shared/site/fields.ts";
import { Label } from "@/components/ui/label";
import { isRecord } from "./emptyValue";
import { FieldEditor } from "./FieldEditor";
import { SectionOutline } from "./SectionOutline";
import {
  newSection,
  sectionActions,
  sectionsOf,
  withSections,
} from "./sectionEdits";

/** A page: its sections in order, the chosen section's fields, a way to add one, and its SEO. */
export function PageEditor(props: {
  pageField: Field;
  sectionField: VariantsField;
  content: unknown;
  onChange: (content: unknown) => void;
}) {
  const [selected, setSelected] = useState(0);
  const sections = sectionsOf(props.content);
  const labels = Object.fromEntries(
    Object.entries(props.sectionField.variants).map(([type, group]) => [
      type,
      group.label,
    ]),
  );
  const seoField =
    props.pageField.kind === "group" ? props.pageField.fields.seo : undefined;
  function setSections(next: typeof sections, select = selected) {
    props.onChange(withSections(props.content, next));
    setSelected(Math.min(select, next.length - 1));
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionOutline
        sections={sections}
        labels={labels}
        selected={selected}
        onSelect={setSelected}
        onMove={(index, offset) =>
          setSections(
            sectionActions.move(sections, index, offset),
            index + offset,
          )
        }
        onToggleHidden={(index) =>
          setSections(sectionActions.toggleHidden(sections, index))
        }
        onDuplicate={(index) =>
          setSections(sectionActions.duplicate(sections, index), index + 1)
        }
        onDelete={(index) =>
          setSections(sectionActions.remove(sections, index))
        }
      />

      <select
        className="h-10 rounded-md border bg-background px-3 text-sm"
        value=""
        onChange={(event) => {
          const added = newSection(
            props.sectionField,
            event.target.value,
            sections,
          );
          setSections([...sections, added], sections.length);
        }}
      >
        <option value="" disabled>
          הוספת סקשן…
        </option>
        {Object.entries(labels).map(([type, label]) => (
          <option key={type} value={type}>
            {label}
          </option>
        ))}
      </select>

      {sections[selected] && (
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">{labels[sections[selected].type]}</h3>
          <FieldEditor
            field={props.sectionField}
            value={sections[selected]}
            onChange={(next) =>
              isRecord(next) &&
              setSections(
                sections.map((section, at) =>
                  at === selected ? { ...section, ...next } : section,
                ),
              )
            }
          />
        </section>
      )}

      {seoField && (
        <section className="flex flex-col gap-3 border-t pt-4">
          <Label>תצוגה בגוגל ובשיתוף</Label>
          <FieldEditor
            field={seoField}
            value={isRecord(props.content) ? props.content.seo : undefined}
            onChange={(seo) =>
              props.onChange({
                ...(isRecord(props.content) ? props.content : {}),
                seo,
              })
            }
          />
        </section>
      )}
    </div>
  );
}
