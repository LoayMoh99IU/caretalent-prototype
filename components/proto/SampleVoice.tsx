"use client";

import { useEffect, useState } from "react";
import { SAMPLE_RESUME } from "@/lib/nurse";

// What a good answer sounds like: made-up words, read by the browser's own voice.
export default function SampleVoice() {
  const [playing, setPlaying] = useState(false);
  const [can, setCan] = useState(false);
  useEffect(() => { setCan("speechSynthesis" in window); return () => window.speechSynthesis?.cancel(); }, []);
  function play() {
    const s = window.speechSynthesis;
    s.cancel();
    if (playing) return setPlaying(false);
    const u = new SpeechSynthesisUtterance(SAMPLE_RESUME);
    u.lang = "en-US"; u.onend = () => setPlaying(false); u.onerror = () => setPlaying(false);
    setPlaying(true); s.speak(u);
  }
  return (
    <details className="ct-details">
      <summary>See a sample</summary>
      <p>&ldquo;{SAMPLE_RESUME}&rdquo;</p>
      {can && <button type="button" className="ct-link ct-flush" onClick={play}>{playing ? "Stop" : "Hear it"}</button>}
      <p className="ct-small ct-muted">Made up, and read by your browser&apos;s voice.</p>
    </details>
  );
}
