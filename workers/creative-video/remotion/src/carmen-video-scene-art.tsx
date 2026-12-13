// The drawn parts of a CarmenVideo scene around the website: rising bubbles and Carmen herself.
import React from "react";
import { Img } from "remotion";
import type { Scene } from "./video";

export function Bubbles({
  frame,
  width,
  height,
}: {
  frame: number;
  width: number;
  height: number;
}) {
  return (
    <>
      {Array.from({ length: 22 }, (_, i) => {
        const x = (i * 139 + 53) % width;
        const y = (i * 211 + frame * (1 + (i % 3)) * 2) % (height + 150);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: height - y,
              width: 6 + (i % 4) * 6,
              height: 6 + (i % 4) * 6,
              border: "2px solid #b9faff77",
              borderRadius: "50%",
              opacity: 0.25 + (i % 5) * 0.1,
            }}
          />
        );
      })}
    </>
  );
}

export function Character({
  scene,
  frame,
  characterX,
}: {
  scene: Scene;
  frame: number;
  characterX: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        top: "25%",
        left: characterX,
        transform: `translateY(${Math.sin(frame / 16) * 15}px)`,
        width: "40%",
        height: "34%",
      }}
    >
      {scene.carmen ? (
        <Img
          src={scene.carmen}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      ) : (
        <div
          style={{
            textAlign: "center",
            fontSize: 180,
            filter: "drop-shadow(0 0 30px #08f467)",
          }}
        >
          🕵️‍♀️
        </div>
      )}
    </div>
  );
}
