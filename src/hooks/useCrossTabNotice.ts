import { useCallback, useEffect, useRef, useState } from "react";

const CROSS_TAB_NOTICE_DURATION_MS = 8_000;

// Transient notice shown to the player; each call gets a new id so repeated
// messages restart the display, and the notice clears itself after a delay.
export function useCrossTabNotice() {
  const [crossTabNotice, setCrossTabNotice] = useState<{ id: number; message: string } | null>(null);
  const noticeIdRef = useRef(0);

  const showCrossTabNotice = useCallback((message: string) => {
    noticeIdRef.current += 1;
    setCrossTabNotice({ id: noticeIdRef.current, message });
  }, []);

  useEffect(() => {
    if (!crossTabNotice) return;
    const timeout = window.setTimeout(() => setCrossTabNotice(null), CROSS_TAB_NOTICE_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [crossTabNotice]);

  return { crossTabNotice, showCrossTabNotice };
}
