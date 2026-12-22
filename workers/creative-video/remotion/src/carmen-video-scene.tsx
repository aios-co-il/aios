// One scene of the CarmenVideo promo: the sea, the website card, Carmen, the caption and, on the
// last scene, the CARMEN mark.
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { clamp, green, ocean } from "./carmen-video-look";
import { Bubbles, Character } from "./carmen-video-scene-art";
import { WebsiteCard } from "./carmen-video-website";
import type { Scene } from "./video";

export function SceneView({ scene }: { scene: Scene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const progress = frame / scene.durationFrames;
  const enter = spring({ frame, fps, config: { damping: 200 } });
  const rise = interpolate(
    progress,
    [0, 1],
    [height * 0.7, -height * 0.28],
    clamp,
  );
  const sink = interpolate(
    progress,
    [0, 1],
    [-height * 0.12, height * 0.3],
    clamp,
  );
  const websiteY =
    scene.kind === "sink" || scene.kind === "chaos"
      ? sink
      : scene.kind === "lift" || scene.kind === "surface"
        ? rise
        : height * 0.1;
  const zoom = interpolate(progress, [0, 1], [1, 1.12], clamp);
  const inflate =
    scene.kind === "arrival"
      ? interpolate(progress, [0.25, 0.85], [0.1, 1], clamp)
      : 1;
  const characterX = interpolate(
    progress,
    [0, 0.65],
    [width * 0.8, width * 0.08],
    clamp,
  );
  return (
    <AbsoluteFill
      style={{
        background:
          scene.kind === "surface" || scene.kind === "cta"
            ? "linear-gradient(#67c9d5 0%,#d5f6ef 47%,#065067 48%,#031a30 100%)"
            : ocean,
        overflow: "hidden",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        {scene.background ? (
          <Img
            src={scene.background}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at 45% 5%, #33c8cb44, transparent 60%)",
            }}
          />
        )}
        <Bubbles frame={frame} width={width} height={height} />
        {scene.kind !== "cta" && (
          <WebsiteCard
            scene={scene}
            progress={progress}
            websiteY={websiteY}
            inflate={inflate}
          />
        )}
        {(scene.kind === "arrival" || scene.kind === "lift") && (
          <Character scene={scene} frame={frame} characterX={characterX} />
        )}
      </AbsoluteFill>
      <div
        dir="rtl"
        style={{
          position: "absolute",
          bottom: scene.kind === "cta" ? "25%" : "8%",
          left: "6%",
          width: "88%",
          padding: "30px 24px",
          fontSize: scene.kind === "cta" ? 67 : 57,
          fontWeight: 900,
          textAlign: "center",
          color: "white",
          textShadow: "0 5px 15px #000",
          opacity: enter,
          background:
            "linear-gradient(90deg,transparent,#061a2bbb,transparent)",
          borderRadius: 20,
        }}
      >
        {scene.caption}
      </div>
      {scene.kind === "cta" && (
        <div
          style={{
            position: "absolute",
            top: "30%",
            width: "100%",
            textAlign: "center",
            fontSize: 78,
            fontWeight: 900,
            color: green,
            letterSpacing: 3,
          }}
        >
          {"CARMEN"}
          <div style={{ fontSize: 40, color: "white" }}>MARKETING OS</div>
        </div>
      )}
      {scene.voiceover && <Audio src={scene.voiceover} />}
    </AbsoluteFill>
  );
}
