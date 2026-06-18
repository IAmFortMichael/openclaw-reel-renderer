import type { GeneratedGraphic } from "../lib/types";

interface DocumentCardProps {
  graphic: GeneratedGraphic;
}

function headingFontSize(text: string): number {
  const len = text.length;
  if (len <= 6) return 44;
  if (len <= 9) return 38;
  if (len <= 12) return 32;
  return 26;
}

export const DocumentCard: React.FC<DocumentCardProps> = ({ graphic }) => {
  return (
    <div
      style={{
        width: 340,
        height: 520,
        backgroundColor: "#000",
        borderRadius: 12,
        padding: "36px 28px 24px",
        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          color: "#fff",
          fontFamily: "Impact, 'Arial Black', Arial, sans-serif",
          fontSize: headingFontSize(graphic.heading),
          fontWeight: 900,
          textTransform: "uppercase",
          letterSpacing: 2,
          lineHeight: 1.15,
          flexShrink: 0,
          wordBreak: "break-word",
        }}
      >
        {graphic.heading}
      </div>
      <div
        style={{
          width: "100%",
          height: 1,
          backgroundColor: "rgba(255, 255, 255, 0.2)",
          margin: "16px 0",
          flexShrink: 0,
        }}
      />
      <div
        style={{
          color: "#fff",
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: 19,
          fontWeight: 400,
          lineHeight: 1.55,
          overflow: "hidden",
          flex: 1,
          whiteSpace: "pre-line",
        }}
      >
        {graphic.body}
      </div>
      <div
        style={{
          flexShrink: 0,
          height: 1,
          backgroundColor: "rgba(255, 255, 255, 0.1)",
          marginTop: 12,
        }}
      />
    </div>
  );
};
