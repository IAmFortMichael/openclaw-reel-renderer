import { Img, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { SPRING_CONFIG } from "../lib/constants";
import type { LogoGraphic } from "../lib/types";

interface LogoClusterProps {
  logos: readonly LogoGraphic[];
  delay?: number;
}

export const LogoCluster: React.FC<LogoClusterProps> = ({ logos, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        gap: 40,
      }}
    >
      {logos.map((logo, index) => {
        const stagger = delay + index * 4;
        const delayedFrame = Math.max(0, frame - stagger);
        const scale = spring({
          frame: delayedFrame,
          fps,
          config: {
            ...SPRING_CONFIG,
            damping: 14,
          },
        });
        const opacity = delayedFrame > 0 ? 1 : 0;

        return (
          <div
            key={logo.name}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
              opacity,
              transform: `scale(${scale})`,
            }}
          >
            {logo.imageUrl ? (
              <div
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "3px solid rgba(255, 255, 255, 0.2)",
                  boxShadow: "0 4px 20px rgba(0, 0, 0, 0.5)",
                }}
              >
                <Img
                  src={logo.imageUrl}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              </div>
            ) : (
              <div
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: "50%",
                  backgroundColor: "rgba(255, 255, 255, 0.15)",
                  border: "3px solid rgba(255, 255, 255, 0.3)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 36,
                  fontWeight: 700,
                  color: "#fff",
                  fontFamily: "Arial, Helvetica, sans-serif",
                  textShadow: "0 2px 8px rgba(0,0,0,0.5)",
                }}
              >
                {logo.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div
              style={{
                color: "#fff",
                fontFamily: "Arial, Helvetica, sans-serif",
                fontSize: 18,
                fontWeight: 700,
                textAlign: "center",
                textShadow: "0 2px 8px rgba(0, 0, 0, 0.6)",
                whiteSpace: "nowrap",
              }}
            >
              {logo.name}
            </div>
          </div>
        );
      })}
    </div>
  );
};
