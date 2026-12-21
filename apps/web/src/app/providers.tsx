"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { ToastProvider } from "@/design-system";
import {
  MotionPreferenceProvider,
  useMotionPreference,
} from "@/lib/motionPreference";

function MotionBridge({ children }: { children: React.ReactNode }) {
  const { reducedMotion } = useMotionPreference();
  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      <ToastProvider>{children}</ToastProvider>
    </MotionConfig>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionPreferenceProvider>
      <MotionBridge>{children}</MotionBridge>
    </MotionPreferenceProvider>
  );
}
