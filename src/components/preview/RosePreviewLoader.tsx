"use client";

import dynamic from "next/dynamic";

export const RosePreviewLoader = dynamic(() => import("./RosePreview"), { ssr: false });
