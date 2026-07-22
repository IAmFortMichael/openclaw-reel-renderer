import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FADE_OUT_DURATION, SPRING_CONFIG } from "../lib/constants";

interface AnimatedTitleProps {
  text: string;
  durationInFrames: number;
  fontSize?: number;
}

export const AnimatedTitle: React.FC<AnimatedTitleProps> = ({
  text,
  durationInFrames,
  fontSize = 52,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const entrance = spring({
    frame,
    fps,
    config: SPRING_CONFIG,
  });

  const fadeOut = interpolate(
    frame,
    [durationInFrames - FADE_OUT_DURATION, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const translateY = interpolate(entrance, [0, 1], [40, 0]);

  return (
    <div
      style={{
        opacity: entrance * fadeOut,
        transform: `translateY(${translateY}px)`,
        color: "white",
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize,
        fontWeight: 800,
        textAlign: "center",
        textTransform: "uppercase",
        letterSpacing: 2,
        textShadow: "0 2px 8px rgba(0, 0, 0, 0.6)",
        lineHeight: 1.2,
        padding: "0 40px",
        wordBreak: "break-word",
        overflowWrap: "break-word",
        maxWidth: "100%",
        boxSizing: "border-box",
      }}
    >
      {text}
    </div>
  );
};
