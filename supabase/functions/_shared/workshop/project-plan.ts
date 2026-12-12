/** A new workshop project's plan, from one free sentence plus whatever the model already knows. */

import {
  type ContentType,
  DEFAULT_VISUAL_STYLE,
  type Format,
  inferContentType,
  inferFilmSeconds,
  inferFormats,
  inferKind,
  isFormat,
  MAX_FILM_SECONDS,
  planScenes,
  type ProjectKind,
  titleFromBrief,
} from "./defaults.ts";

export interface StartProjectInput {
  brief: string;
  title?: string;
  kind?: ProjectKind;
  formats?: Array<string>;
  duration_s?: number;
  visual_style?: string;
}

export interface StartProjectPlan {
  title: string;
  kind: ProjectKind;
  projectType: "video" | "static" | "landing";
  format: Format;
  formats: Array<Format>;
  contentType: ContentType;
  visualStyle: string;
  film: { totalSeconds: number; scenes: number; sceneSeconds: number } | null;
  summary: string;
}

/** Everything the project needs, from one free sentence plus whatever the model already knows. */
export function planProject(input: StartProjectInput): StartProjectPlan {
  const brief = input.brief.trim();
  const kind = input.kind ?? inferKind(brief);
  const projectType =
    kind === "video" ? "video" : kind === "landing" ? "landing" : "static";
  const named = (input.formats ?? []).filter(isFormat);
  const formats = named.length > 0 ? named : inferFormats(brief, kind);
  const totalSeconds =
    projectType === "video"
      ? Number.isFinite(input.duration_s)
        ? Math.min(
            Math.max(Math.round(Number(input.duration_s)), 3),
            MAX_FILM_SECONDS,
          )
        : inferFilmSeconds(brief)
      : 0;
  const film =
    projectType === "video"
      ? { totalSeconds, ...planScenes(totalSeconds) }
      : null;
  const title = input.title?.trim() || titleFromBrief(brief);
  const visualStyle = input.visual_style?.trim() || DEFAULT_VISUAL_STYLE;
  const summary = film
    ? `סרטון ${formats[0]}, ${film.totalSeconds} שניות, ${film.scenes} סצנות`
    : kind === "landing"
      ? "עמוד נחיתה: קופי וסגנון עיצובי"
      : kind === "campaign"
        ? `קמפיין: קונספטים, קופי ומודעות בפורמטים ${formats.join(", ")}`
        : `מודעה בפורמטים ${formats.join(", ")}`;
  return {
    title,
    kind,
    projectType,
    format: formats[0],
    formats,
    contentType: inferContentType(brief, kind),
    visualStyle,
    film,
    summary,
  };
}
