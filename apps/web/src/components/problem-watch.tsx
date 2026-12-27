'use client';
import { useEffect } from 'react';
import { RequestError } from '@/lib/api';
import { tellProblem } from '@/lib/problem';

/** Errors outside a page's own drawing, such as in a tap. A failed request is known to the server, and a browser add-on is not ours. */
export function ProblemWatch() {
  useEffect(() => {
    const failed = (e: ErrorEvent) => { if (e.error && e.filename.startsWith(location.origin)) tellProblem(e.error); };
    const refused = (e: PromiseRejectionEvent) => { if (e.reason instanceof Error && !(e.reason instanceof RequestError) && e.reason.stack?.includes(location.origin)) tellProblem(e.reason); };
    window.addEventListener('error', failed);
    window.addEventListener('unhandledrejection', refused);
    return () => { window.removeEventListener('error', failed); window.removeEventListener('unhandledrejection', refused); };
  }, []);
  return null;
}
