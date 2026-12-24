'use client';
import { useEffect, useState } from 'react';

// Google refuses OAuth inside the embedded browsers of social apps, which is where ad clicks open.
// Facebook may refuse it there too, depending on the app and device.
export function InAppBrowserNote() {
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => {
    setEmbedded(
      /FBAN|FBAV|FB_IAB|Instagram|Barcelona|Twitter for|TikTok|musical_ly|; wv\)/.test(
        navigator.userAgent,
      ),
    );
  }, []);
  return embedded ? (
    <p className="landing-note" role="status">
      You’re inside another app’s browser, where sign-in may be blocked. Open the menu (⋯) and
      choose “Open in browser” first.
    </p>
  ) : null;
}
