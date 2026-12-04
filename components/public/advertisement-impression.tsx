"use client";

import { useEffect, useRef } from "react";

export function AdvertisementImpression({
  token,
}: {
  token: string;
}) {
  const element = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = element.current;
    if (!node || !token) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let sent = false;
    const report = () => {
      if (sent) return;
      sent = true;
      void fetch("/api/public/advertisements/impression", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        keepalive: true,
      }).then((response) => {
        if (!response.ok) {
          console.error("[advertisements] impression was not recorded", response.status);
        }
      }).catch((error: unknown) => {
        console.error("[advertisements] impression request failed", error);
      });
    };

    if (!("IntersectionObserver" in window)) {
      report();
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (!timer) timer = setTimeout(report, 1000);
        } else if (timer) {
          clearTimeout(timer);
          timer = undefined;
        }
      },
      { threshold: [0, 0.5, 1] },
    );
    observer.observe(node);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [token]);

  return <span aria-hidden="true" className="pointer-events-none absolute inset-0" ref={element} />;
}
