"use client";
import { useEffect } from "react";

// Registra el service worker (public/sw.js) para que la web funcione como app y sin conexión.
export function RegisterSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
