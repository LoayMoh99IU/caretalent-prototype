"use client";

import { useEffect, useRef, useState } from "react";
import { clock } from "@/lib/nurse";

// Records voice or video in the browser. The recording is a blob in this tab's memory: nothing here
// uploads it or writes it to storage, and it's gone when the tab closes or the page is refreshed.
// Whoever holds the take (onChange) frees it with URL.revokeObjectURL.
export type Take = { url: string; seconds: number; video: boolean };

type Phase = "idle" | "asking" | "recording" | "stopping";
const TYPES = {
  voice: ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"],
  video: ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"],
};

export default function Recorder({ kind, max, take, onChange, onBusy, prompts, noun = "recording" }: {
  kind: "voice" | "video";
  max: number; // seconds
  take: Take | null;
  onChange: (t: Take | null) => void;
  onBusy?: (busy: boolean) => void;
  prompts?: string[];
  noun?: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [prompt, setPrompt] = useState(0);
  const [error, setError] = useState("");
  const [said, setSaid] = useState(""); // for screen readers
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const live = useRef<HTMLVideoElement>(null);
  const run = useRef(0); // goes up when a run is dropped, so a late answer from the browser is ignored
  const stopButton = useRef<HTMLButtonElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const cb = useRef({ onChange, onBusy });
  cb.current = { onChange, onBusy };

  function release() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }
  // Leaving the page turns the microphone and camera off and drops an unfinished recording.
  useEffect(() => () => { run.current++; if (recorder.current?.state === "recording") recorder.current.stop(); release(); cb.current.onBusy?.(false); }, []);
  useEffect(() => { if (phase === "recording") { if (live.current) live.current.srcObject = stream.current; stopButton.current?.focus(); } }, [phase]);

  async function start() {
    setError(""); setSaid("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(`This browser can't record ${kind}. Try the latest Chrome, Safari or Edge.`);
      return;
    }
    const mine = ++run.current;
    setPhase("asking"); cb.current.onBusy?.(true);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === "video" ? { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } : false });
      if (mine !== run.current) { s.getTracks().forEach((t) => t.stop()); return; }
      stream.current = s;
      const mimeType = TYPES[kind].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(s, mimeType ? { mimeType } : undefined);
      recorder.current = r;
      const chunks: Blob[] = [];
      const t0 = Date.now();
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        release();
        if (mine !== run.current) return;
        const length = Math.min(max, Math.max(1, Math.round((Date.now() - t0) / 1000)));
        setPhase("idle"); cb.current.onBusy?.(false);
        if (!chunks.length) { setError(`Nothing was recorded. Check your ${kind === "video" ? "camera and microphone" : "microphone"} and try again.`); return; }
        cb.current.onChange({ url: URL.createObjectURL(new Blob(chunks, { type: r.mimeType })), seconds: length, video: kind === "video" });
        setSaid(`Recorded ${clock(length)}. You can play it back or record it again.`);
        setTimeout(() => again.current?.focus(), 0);
      };
      r.start(1000);
      setSeconds(0); setPrompt(0); setPhase("recording"); setSaid("Recording.");
      timer.current = setInterval(() => {
        const s2 = (Date.now() - t0) / 1000;
        setSeconds(Math.min(max, s2));
        if (max - s2 <= 30 && max - s2 > 29) setSaid("30 seconds left.");
        if (s2 >= max) stop();
      }, 250);
    } catch (e) {
      if (mine !== run.current) return;
      release(); setPhase("idle"); cb.current.onBusy?.(false);
      const name = (e as DOMException)?.name;
      const what = kind === "video" ? "camera and microphone" : "microphone";
      setError(name === "NotAllowedError" ? `Your browser is blocking the ${what}. Allow it in the browser's settings for this site, then try again.`
        : name === "NotFoundError" ? `We couldn't find a ${what} on this device.`
        : `We couldn't start the ${what}. Close other apps that use it, then try again.`);
    }
  }
  function stop() {
    if (recorder.current?.state !== "recording") return;
    if (timer.current) clearInterval(timer.current);
    setPhase("stopping");
    recorder.current.stop();
  }

  const on = phase === "recording" || phase === "stopping";
  return (
    <div className="ct-recorder">
      {on && kind === "video" && <video ref={live} className="ct-video" autoPlay muted playsInline aria-label="Your camera" />}
      {on && prompts && (
        <div className="ct-prompt" aria-live="polite">
          <p className="ct-label">Question {prompt + 1} of {prompts.length}</p>
          <p className="ct-strong">{prompts[prompt]}</p>
        </div>
      )}
      {on ? (
        <>
          <p className="ct-rec"><span className="ct-recdot" aria-hidden="true" /><span role="timer">{clock(seconds)} of {clock(max)}</span></p>
          <div className="ct-row">
            {prompts && prompt < prompts.length - 1 && <button type="button" className="ct-btn ct-ghost" onClick={() => setPrompt(prompt + 1)}>Next question</button>}
            <button ref={stopButton} type="button" className="ct-btn" disabled={phase === "stopping"} onClick={stop}>Stop recording</button>
          </div>
        </>
      ) : take ? (
        <>
          {take.video ? <video className="ct-video" src={take.url} controls playsInline aria-label={`Your ${noun}`} /> : <audio className="ct-audio" src={take.url} controls aria-label={`Your ${noun}`} />}
          <p className="ct-small">{clock(take.seconds)} long. Only you can play it.</p>
          <div className="ct-row">
            <button ref={again} type="button" className="ct-btn ct-ghost" disabled={phase === "asking"} onClick={start}>Record again</button>
            <button type="button" className="ct-link" onClick={() => { onChange(null); setSaid("Recording deleted."); setTimeout(() => first.current?.focus(), 0); }}>Delete</button>
          </div>
        </>
      ) : (
        <button ref={first} type="button" className="ct-btn ct-ghost" disabled={phase === "asking"} onClick={start}>
          {phase === "asking" ? "Waiting for your OK…" : kind === "video" ? "Record a video" : "Record your voice"}
        </button>
      )}
      {error && <p className="ct-small ct-errtext" role="alert">{error}</p>}
      <p className="ct-sr" role="status">{said}</p>
    </div>
  );
}
