"use client";

import { useEffect } from "react";
import { boardFromCode, save } from "@/lib/demo";

// Reads ?src= from a job board's tracked link and remembers that board for the apply form.
export default function SourceTracker() {
  useEffect(() => {
    const board = boardFromCode(new URLSearchParams(window.location.search).get("src"));
    if (board) save({ arrivedFrom: board });
  }, []);
  return null;
}
