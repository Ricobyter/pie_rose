"use client";

import { useCallback, useReducer } from "react";
import { experienceReducer, initialExperience } from "@/lib/experienceMachine";
import type { SymbolOrigin } from "@/types/experience";

export function useExperience() {
  const [state, dispatch] = useReducer(experienceReducer, initialExperience);

  const begin = useCallback(
    (origin: SymbolOrigin | null) => dispatch({ type: "begin", origin }),
    [],
  );
  const complete = useCallback(() => dispatch({ type: "complete" }), []);
  const expand = useCallback(() => dispatch({ type: "expand" }), []);
  const bloom = useCallback(() => dispatch({ type: "bloom" }), []);
  const bloomed = useCallback(() => dispatch({ type: "bloomed" }), []);
  const replay = useCallback(() => dispatch({ type: "replay" }), []);
  const reset = useCallback(() => dispatch({ type: "reset" }), []);

  return { ...state, begin, complete, expand, bloom, bloomed, replay, reset };
}
