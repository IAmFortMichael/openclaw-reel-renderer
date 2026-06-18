import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useVideoConfig } from "remotion";

interface BackgroundVideoProps {
  src?: string;
  src2?: string;
  cutFrame?: number;
}

export const BackgroundVideo: React.FC<BackgroundVideoProps> = ({ src, src2, cutFrame = 96 }) => {
  const { durationInFrames } = useVideoConfig();
  const resolvedSrc = src && src.startsWith("http") ? src : staticFile(src || "bgvid.mp4");

  if (!src2) {
    return (
      <AbsoluteFill>
        <OffthreadVideo
          muted
          src={resolvedSrc}
          playbackRate={15 / 16}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
        <AbsoluteFill style={{ backgroundColor: "rgba(0, 0, 0, 0.15)" }} />
      </AbsoluteFill>
    );
  }

  const resolvedSrc2 = src2.startsWith("http") ? src2 : staticFile(src2);
  const clip2Duration = durationInFrames - cutFrame;

  return (
    <AbsoluteFill>
      <Sequence from={0} durationInFrames={cutFrame}>
        <OffthreadVideo
          muted
          src={resolvedSrc}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </Sequence>
      <Sequence from={cutFrame} durationInFrames={clip2Duration}>
        <OffthreadVideo
          muted
          src={resolvedSrc2}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </Sequence>
      <AbsoluteFill style={{ backgroundColor: "rgba(0, 0, 0, 0.15)" }} />
    </AbsoluteFill>
  );
};
