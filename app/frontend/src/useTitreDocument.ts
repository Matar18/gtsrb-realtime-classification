import { useEffect } from 'react';

/** Équivalent des titres de document par route côté Angular Router. */
export function useTitreDocument(titre: string): void {
  useEffect(() => {
    document.title = titre;
  }, [titre]);
}
