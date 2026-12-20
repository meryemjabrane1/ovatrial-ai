"use client";

import { useCallback, useReducer, useRef } from "react";
import { MAX_UPLOAD_BYTES, TOO_LARGE_MESSAGE } from "@/lib/limits";
import type {
  Engine,
  PatientProfile,
  PatientSummary,
  PipelineEvent,
  ShortlistItem,
  StepId,
  TrialMatch,
} from "@/lib/types";

export type StepState = { status: "pending" | "active" | "done"; detail?: string };

export interface AnalysisState {
  status: "idle" | "running" | "done" | "error";
  engine?: { engine: Engine; note: string };
  steps: Record<StepId, StepState>;
  sourceName?: string;
  profile?: PatientProfile;
  shortlist?: { considered: number; items: ShortlistItem[] };
  matches: TrialMatch[];
  trialErrors: { nctId: string; title: string; message: string }[];
  patientSummary?: PatientSummary;
  elapsedMs?: number;
  startedAt?: number;
  finishedAt?: number;
  error?: string;
}

const emptySteps = (): Record<StepId, StepState> => ({
  read: { status: "pending" },
  extract: { status: "pending" },
  triage: { status: "pending" },
  screen: { status: "pending" },
  summary: { status: "pending" },
});

const initial: AnalysisState = { status: "idle", steps: emptySteps(), matches: [], trialErrors: [] };

type Action =
  | { type: "start"; sourceName: string; keepProfile?: PatientProfile }
  | { type: "event"; event: PipelineEvent }
  | { type: "fail"; message: string }
  | { type: "reset" };

function reducer(state: AnalysisState, action: Action): AnalysisState {
  switch (action.type) {
    case "start":
      return {
        ...initial,
        status: "running",
        steps: emptySteps(),
        sourceName: action.sourceName,
        profile: action.keepProfile,
        startedAt: Date.now(),
      };
    case "reset":
      return initial;
    case "fail":
      return { ...state, status: "error", error: action.message, finishedAt: Date.now() };
    case "event": {
      const e = action.event;
      switch (e.type) {
        case "engine":
          return { ...state, engine: { engine: e.engine, note: e.note } };
        case "step":
          return { ...state, steps: { ...state.steps, [e.step]: { status: e.status, detail: e.detail } } };
        case "profile":
          return { ...state, profile: e.profile, sourceName: e.sourceName };
        case "shortlist":
          return { ...state, shortlist: { considered: e.considered, items: e.items } };
        case "trial":
          return { ...state, matches: [...state.matches.filter((m) => m.nctId !== e.match.nctId), e.match] };
        case "trialError":
          return { ...state, trialErrors: [...state.trialErrors, { nctId: e.nctId, title: e.title, message: e.message }] };
        case "patientSummary":
          return { ...state, patientSummary: e.summary };
        case "done":
          return { ...state, status: "done", elapsedMs: e.elapsedMs, finishedAt: Date.now() };
        case "error":
          return { ...state, status: "error", error: e.message, finishedAt: Date.now() };
      }
    }
  }
  return state;
}

export function useAnalysis() {
  const [state, dispatch] = useReducer(reducer, initial);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (form: FormData, sourceName: string, keepProfile?: PatientProfile) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    dispatch({ type: "start", sourceName, keepProfile });
    const file = form.get("file");
    if (file instanceof File && file.size > MAX_UPLOAD_BYTES) {
      dispatch({ type: "fail", message: TOO_LARGE_MESSAGE });
      return;
    }
    try {
      const res = await fetch("/api/analyze", { method: "POST", body: form, signal: controller.signal });
      if (res.status === 413) throw new Error(TOO_LARGE_MESSAGE);
      if (!res.ok || !res.body) throw new Error(`The server returned ${res.status}.`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          const event = JSON.parse(line) as PipelineEvent;
          if (event.type === "done" || event.type === "error") finished = true;
          dispatch({ type: "event", event });
        }
      }
      if (!finished) dispatch({ type: "fail", message: "The connection closed before the analysis finished." });
    } catch (error) {
      if (controller.signal.aborted) return;
      dispatch({ type: "fail", message: error instanceof Error ? error.message : "Network error." });
    }
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "reset" });
  }, []);

  return { state, run, reset };
}
