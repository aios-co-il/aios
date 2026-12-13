// The website card of a CarmenVideo scene: the client's site (or a drawn stand-in) that sinks,
// rises or waits, with Carmen's floats inflating under it once she arrives.
import React from "react";
import { Img, interpolate } from "remotion";
import { green } from "./carmen-video-look";
import type { Scene } from "./video";

export function WebsiteCard({
  scene,
  progress,
  websiteY,
  inflate,
}: {
  scene: Scene;
  progress: number;
  websiteY: number;
  inflate: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        top: "32%",
        left: "11%",
        width: "78%",
        height: "29%",
        transform: `translateY(${websiteY}px) rotate(${scene.kind === "sink" ? interpolate(progress, [0, 1], [-8, 8]) : 0}deg)`,
        filter: "drop-shadow(0 24px 40px #0009)",
      }}
    >
      {scene.website ? (
        <Img
          src={scene.website}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      ) : (
        <div
          style={{
            height: "100%",
            background: "linear-gradient(140deg,#164257,#05172b)",
            border: "8px solid #64d6db",
            borderRadius: 28,
            boxShadow: "0 0 50px #03d0cc55",
            padding: 32,
          }}
        >
          <div style={{ display: "flex", gap: 15, marginBottom: 30 }}>
            {[0, 1, 2].map((n) => (
              <span
                key={n}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  background: green,
                }}
              />
            ))}
          </div>
          <div
            style={{
              fontSize: 58,
              color: "white",
              fontWeight: 900,
              textAlign: "center",
            }}
          >
            YOUR WEBSITE
          </div>
          <div
            style={{
              height: 14,
              margin: "30px 0",
              background: "#45c2d488",
            }}
          />
          <div style={{ height: 14, background: "#45c2d444" }} />
        </div>
      )}
      {(scene.kind === "arrival" ||
        scene.kind === "lift" ||
        scene.kind === "surface") &&
        [-1, 1].map((side) => (
          <div
            key={side}
            style={{
              position: "absolute",
              left: side === -1 ? "4%" : "69%",
              bottom: -90,
              width: "28%",
              height: 120,
              background:
                "radial-gradient(ellipse at 50% 30%,#b6ffd7,#08f467 60%,#046b40)",
              borderRadius: "48%",
              boxShadow: "0 0 35px #08f46799",
              transform: `scale(${inflate})`,
            }}
          />
        ))}
    </div>
  );
}
