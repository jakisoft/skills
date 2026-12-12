import React from "react";
import { Composition } from "remotion";
import P from "./project.json";
import { Video } from "./video/Video";

export const Root: React.FC = () => <>
  <Composition id="Doc" component={Video} width={P.width} height={P.height} fps={P.fps} durationInFrames={Math.max(1, Math.ceil(P.duration * P.fps))} />
</>;
