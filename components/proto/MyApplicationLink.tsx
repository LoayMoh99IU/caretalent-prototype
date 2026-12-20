"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { load } from "@/lib/demo";

// Shows a link to the nurse status page once this browser has sent an application.
export default function MyApplicationLink({ className, label = "Your application", before = "" }: { className?: string; label?: string; before?: string }) {
  const [has, setHas] = useState(false);
  useEffect(() => setHas(!!load().mineId), []);
  if (!has) return null;
  return <>{before}<Link href="/nurse/status" className={className}>{label}</Link></>;
}
