import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0b0f14 0%, #16BFA6 140%)",
          color: "#16BFA6",
          fontSize: 280,
          fontWeight: 700,
        }}
      >
        W
      </div>
    ),
    size
  );
}
