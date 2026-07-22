import { interpolate, useCurrentFrame } from "remotion";
import { FADE_OUT_DURATION, SUBTITLE_DELAY } from "../lib/constants";

interface AnimatedSubtitleProps {
  text: string;
  durationInFrames: number;
  fontSize?: number;
}

export const AnimatedSubtitle: React.FC<AnimatedSubtitleProps> = ({
  text,
  durationInFrames,
  fontSize = 28,
}) => {
  const frame = useCurrentFrame();

  const fadeIn = interpolate(
    frame,
    [SUBTITLE_DELAY, SUBTITLE_DELAY + 10],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const fadeOut = interpolate(
    frame,
    [durationInFrames - FADE_OUT_DURATION, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <div
      style={{
        opacity: fadeIn * fadeOut,
        color: "rgba(255, 255, 255, 0.85)",
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize,
        fontWeight: 400,
        textAlign: "center",
        marginTop: 12,
        padding: "0 50px",
        textShadow: "0 1px 4px rgba(0, 0, 0, 0.5)",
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
