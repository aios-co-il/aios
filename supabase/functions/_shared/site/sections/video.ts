/** A heading beside a video that plays in place. */
import { sectionHeading, sectionType, video } from "../parts.ts";

export const videoSection = sectionType("סרטון", {
  heading: sectionHeading(),
  video: video("סרטון"),
});
