"use client";

import { Suspense } from "react";
import MonopolyLanding from "./landing/page";

export default function Main() {
  return (
    <Suspense>
      <MonopolyLanding/>
    </Suspense>
  )
}