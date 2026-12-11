'use client';
import { useEffect, useState } from 'react';

// iPhone Safari has no install prompt, so show a one-time tip about Add to Home Screen.
export default function InstallHint() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (ios && !standalone && !localStorage.getItem('installHintSeen')) setShow(true);
  }, []);
  if (!show) return null;
  const hide = () => { localStorage.setItem('installHintSeen', '1'); setShow(false); };
  return (
    <div className="install-hint" role="status">
      <span className="ih-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
      </span>
      <span>Install Mess: tap <b>Share</b>, then <b>Add to Home Screen</b>.</span>
      <button onClick={hide} aria-label="Dismiss">✕</button>
    </div>
  );
}
