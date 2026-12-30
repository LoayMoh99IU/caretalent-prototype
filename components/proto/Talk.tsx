"use client";

import { useEffect, useRef, useState } from "react";
import { TALK_QUESTIONS } from "@/lib/hear";

// The browser's own speech tools: it reads the question out loud and turns the answer into words.
// No sound is kept here, and the words stay in this page. Some browsers send the sound to their own
// speech service to do it, so the page says so before the first question.
type Result = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean; processLocally?: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};
type RecognitionClass = { new (): Recognition; available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string> };
const recognition = (): RecognitionClass | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export default function Talk({ onDone, onTap }: { onDone: (answers: Record<string, string>) => void; onTap: () => void }) {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [listening, setListening] = useState(false);
  const [aloud, setAloud] = useState(true);
  const [can, setCan] = useState<"unknown" | "no" | "service" | "device">("unknown");
  const [error, setError] = useState("");
  const rec = useRef<Recognition | null>(null);
  const late = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const byVoice = useRef(false); // once they've answered out loud, the next question is asked out loud too
  const q = TALK_QUESTIONS[i];
  const text = answers[q.id] ?? "";

  useEffect(() => {
    const R = recognition();
    if (!R) setCan("no");
    else if (R.available) R.available({ langs: ["en-US"], processLocally: true }).then((a) => setCan(a === "available" ? "device" : "service"), () => setCan("service"));
    else setCan("service");
    return quietNow; // leaving the page stops listening and reading out loud
  }, []);

  // rec is cleared first: canceling the voice reports "done", which would otherwise start the microphone
  function quietNow() { const r = rec.current; rec.current = null; if (late.current) clearTimeout(late.current); r?.abort(); window.speechSynthesis?.cancel(); }
  function quiet() { quietNow(); setListening(false); }
  function say(words: string, then: () => void) {
    const s = window.speechSynthesis;
    if (!aloud || !s || typeof SpeechSynthesisUtterance === "undefined") return then();
    s.cancel();
    const u = new SpeechSynthesisUtterance(words);
    u.lang = "en-US";
    let went = false;
    const go = () => { if (!went) { went = true; if (late.current) clearTimeout(late.current); then(); } };
    late.current = setTimeout(go, 1500 + words.length * 90); // some browsers never say that they finished
    u.onend = go; u.onerror = go;
    s.speak(u);
  }
  function listen(id: string, already: string) {
    const R = recognition();
    if (!R) return;
    const r = new R();
    rec.current = r;
    r.lang = "en-US"; r.continuous = true; r.interimResults = true;
    if (can === "device") r.processLocally = true;
    r.onresult = (e) => {
      if (rec.current !== r) return;
      let words = "";
      for (let n = 0; n < e.results.length; n++) words += e.results[n][0].transcript + " ";
      setAnswers((a) => ({ ...a, [id]: `${already} ${words}`.replace(/\s+/g, " ").trim() }));
    };
    r.onerror = (e) => {
      if (rec.current !== r || e.error === "aborted") return;
      if (e.error !== "no-speech") byVoice.current = false; // typing from here on, unless they tap to talk again
      setError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "Your browser is blocking the microphone. Allow it in the browser's settings for this site, or type your answer."
        : e.error === "no-speech" ? "We didn't hear anything. Tap the button and try again, or type your answer."
        : "Listening isn't working just now. You can type your answer instead.");
    };
    r.onend = () => { if (rec.current === r) { rec.current = null; setListening(false); } };
    try { r.start(); } catch { rec.current = null; byVoice.current = false; setListening(false); setError("Listening isn't working just now. You can type your answer instead."); }
  }
  function answer(n = i) {
    const x = TALK_QUESTIONS[n];
    setError(""); setListening(true); byVoice.current = true;
    const mine = {} as Recognition; rec.current = mine; // marks this turn, so Stop during the question cancels it
    mine.abort = () => {};
    say(x.ask, () => { if (rec.current === mine) listen(x.id, answers[x.id] ?? ""); });
  }
  function move(to: number, talk: boolean) {
    quiet(); setError("");
    if (to >= TALK_QUESTIONS.length) return onDone(answers);
    setI(to);
    if (talk) answer(to); else setTimeout(() => heading.current?.focus(), 0);
  }

  return (
    <div className="ct-apply">
      <div className="ct-progress" aria-hidden="true"><div style={{ width: `${((i + 1) / TALK_QUESTIONS.length) * 100}%` }} /></div>
      <p className="ct-small ct-muted">Question {i + 1} of {TALK_QUESTIONS.length}</p>
      <h1 ref={heading} tabIndex={-1} aria-live="polite">{q.ask}</h1>
      <p className="ct-muted">For example: &ldquo;{q.example}&rdquo;</p>
      {can !== "no" && (
        <div className="ct-row">
          {listening ? <button type="button" className="ct-btn" onClick={() => { const r = rec.current; window.speechSynthesis?.cancel(); if (r?.stop) r.stop(); else quiet(); }}><span className="ct-recdot ct-onblue" aria-hidden="true" />Stop listening</button>
            : <button type="button" className={`ct-btn ${text ? "ct-ghost" : ""}`} onClick={() => answer()}>{text ? "Say more" : "Answer out loud"}</button>}
          <label className="ct-check"><input type="checkbox" checked={aloud} onChange={(e) => { setAloud(e.target.checked); if (!e.target.checked) window.speechSynthesis?.cancel(); }} /> Read the questions to me</label>
        </div>
      )}
      <label className="ct-field">{can === "no" ? "Type your answer" : "What we heard. Fix anything, or type instead."}
        <textarea rows={3} value={text} readOnly={listening} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
      </label>
      {error && <p className="ct-small ct-errtext" role="alert">{error}</p>}
      {can === "no" && <p className="ct-small ct-muted">This browser can&apos;t turn speech into words. Typing works the same way.</p>}
      <div className="ct-row">
        <button type="button" className={`ct-btn ${text ? "" : "ct-ghost"}`} onClick={() => move(i + 1, byVoice.current)}>{!text ? "Skip" : i + 1 < TALK_QUESTIONS.length ? "Next question" : "See what we heard"}</button>
        {i > 0 && <button type="button" className="ct-link" onClick={() => move(i - 1, false)}>Back</button>}
        <button type="button" className="ct-link" onClick={() => { quiet(); onTap(); }}>Tap through the questions instead</button>
      </div>
      <p className="ct-small ct-muted">
        {can === "device" ? "Your browser turns your voice into words on this device." : can === "service" ? "Your browser turns your voice into words, and some browsers send the sound to their own speech service to do that." : ""}{" "}
        We don&apos;t record you. The words stay in this browser, and the hospital doesn&apos;t see them. Leave out anything that could identify a patient.
      </p>
    </div>
  );
}
