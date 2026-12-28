"use client"

import React, { useEffect, useState } from 'react';
import { LogoMark } from '@/components/brand/Logo';
import { useAuthStore } from '@/store/useAuthStore';

export default function AppGlobalLoader() {
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const [showLoader, setShowLoader] = useState(true);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // Avoid synchronous setState in effect warning
    const t = setTimeout(() => setIsMounted(true), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (isInitialized) {
      const timer = setTimeout(() => setShowLoader(false), 800);
      return () => clearTimeout(timer);
    } else {
      // Avoid synchronous setState in effect warning
      const timer = setTimeout(() => setShowLoader(true), 0);
      return () => clearTimeout(timer);
    }
  }, [isInitialized]);

  if (!isMounted || !showLoader) return null;

  // Pages that never check who is signed in (404) set data-hide-loader, or this would cover them forever
  return (
    <div
      role="status"
      className={`[body:has([data-hide-loader])_&]:hidden fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-background/95 backdrop-blur-md transition-all duration-700 ease-in-out ${isInitialized ? 'opacity-0 pointer-events-none scale-105' : 'opacity-100 scale-100'
        }`}
    >
      <LogoMark className="size-20 motion-safe:animate-pulse" />
      <p className="mt-5 text-2xl font-semibold tracking-tight">Opsboard</p>
      <span className="sr-only">Loading</span>
    </div>
  );
}
