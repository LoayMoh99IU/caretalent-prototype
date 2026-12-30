"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { load } from "@/lib/demo";

// The way back from a guide: the nurse's own application, or the sample one when they haven't applied.
export default function BackToApplication() {
  const [has, setHas] = useState(false);
  useEffect(() => setHas(!!load().mineId), []);
  return has ? <Link href="/nurse/status">← Your application</Link> : <Link href="/nurse/sample">← Sample application</Link>;
}
