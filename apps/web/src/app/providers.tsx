"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { ToastProvider } from "@/design-system";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>{children}</ToastProvider>
    </MotionConfig>
  );
}
