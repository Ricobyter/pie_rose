import { ImageResponse } from "next/og";
import { theme } from "@/config/theme";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <svg width="64" height="64" viewBox="0 0 64 64">
        <rect width="64" height="64" rx="12" fill={theme.colors.background} />
        <path
          d="M13 24q4-7 13-7h26v7h-9l-2 17q0 6 7 4-2 7-8 6-6-1-5-10l2-17h-9l-6 25h-7l8-25q-6 0-10 4z"
          fill={theme.colors.accent}
        />
      </svg>
    ),
    size,
  );
}
