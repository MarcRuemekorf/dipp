import { ImageResponse } from "next/og";
import { TAG_MARK_PATH } from "@/components/dipp/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const mark =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 8 48 48"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="14" y1="48" x2="52" y2="12"><stop offset="0" stop-color="#FF7A45"/><stop offset="1" stop-color="#F0457D"/></linearGradient></defs>` +
  `<path fill-rule="evenodd" d="${TAG_MARK_PATH}" fill="url(#g)"/></svg>`;

/** The tag mark on white, for home screens. */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#FFFFFF",
      }}
    >
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <img src={`data:image/svg+xml;utf8,${encodeURIComponent(mark)}`} width={124} height={124} />
    </div>,
    size,
  );
}
