import React from "react";
import { AbsoluteFill, Audio, Sequence } from "remotion";
import { SceneView } from "./carmen-video-scene";

export type SceneKind =
  "sink" | "chaos" | "arrival" | "lift" | "surface" | "cta";
export type Scene = {
  id: string;
  durationFrames: number;
  kind: SceneKind;
  caption: string;
  background?: string;
  website?: string;
  carmen?: string;
  voiceover?: string;
};
export type CarmenVideoProps = {
  title: string;
  scenes: Array<Scene>;
  music?: string;
};
export const CarmenVideo: React.FC<CarmenVideoProps> = ({ scenes, music }) => {
  let offset = 0;
  return (
    <AbsoluteFill style={{ background: "#0A1526" }}>
      {scenes.map((scene) => {
        const from = offset;
        offset += scene.durationFrames;
        return (
          <Sequence
            key={scene.id}
            from={from}
            durationInFrames={scene.durationFrames}
          >
            <SceneView scene={scene} />
          </Sequence>
        );
      })}
      {music && <Audio src={music} volume={0.25} />}
    </AbsoluteFill>
  );
};
