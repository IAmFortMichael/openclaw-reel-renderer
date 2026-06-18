import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

interface CtaSceneProps {
  text: string;
}

export const CtaScene: React.FC<CtaSceneProps> = ({ text }) => {
  const frame = useCurrentFrame();

  const fadeIn = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <div
        style={{
          opacity: fadeIn,
          textAlign: "center",
          padding: "0 40px",
        }}
      >
        <div
          style={{
            color: "white",
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: 46,
            fontWeight: 800,
            lineHeight: 1.2,
            letterSpacing: 2,
            textTransform: "uppercase",
            textShadow: "0 2px 8px rgba(0, 0, 0, 0.6)",
          }}
        >
          {text}
        </div>
      </div>
    </AbsoluteFill>
  );
};
