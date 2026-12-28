"use client";

import { Component, type ReactNode } from "react";

/**
 * The scene is decorative. If WebGL is unavailable, drop it and keep the
 * HTML landing screen working.
 */
export class SceneBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
