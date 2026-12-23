import { useEffect, useState } from 'react';

export interface ReadyPdf {
  url: string;
  filename: string;
  file: File;
}

/** Lance la création d'un PDF, garde le résultat à l'écran et affiche les erreurs (jamais d'échec silencieux). */
export function usePdf() {
  const [ready, setReady] = useState<ReadyPdf | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => void (ready && URL.revokeObjectURL(ready.url)), [ready]);

  const make = async (build: () => Promise<{ blob: Blob; filename: string }>) => {
    setBusy(true);
    setError(null);
    setReady(null);
    try {
      const { blob, filename } = await build();
      const file = new File([blob], filename, { type: 'application/pdf' });
      const url = URL.createObjectURL(file);
      setReady({ url, filename, file });
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return { ready, busy, error, make, clear: () => setReady(null) };
}

export function PdfReady({ pdf }: { pdf: ReturnType<typeof usePdf> }) {
  const { ready, error } = pdf;
  if (error)
    return (
      <div className="banner danger" style={{ margin: '14px 0 0' }} role="alert">
        <strong>Le PDF n'a pas pu être créé.</strong> Recharge la page et réessaie. Détail : {error}
      </div>
    );
  if (!ready) return null;
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [ready.file] });
  return (
    <div className="banner info" style={{ margin: '14px 0 0' }} role="status">
      <div style={{ fontWeight: 700, fontSize: 16 }}>Ton PDF est prêt : {ready.filename}</div>
      <p className="small muted" style={{ margin: '4px 0 10px' }}>
        Si le téléchargement n'a pas démarré tout seul, utilise un de ces boutons.
      </p>
      <div className="row">
        <a className="btn primary" href={ready.url} download={ready.filename}>
          Enregistrer le PDF
        </a>
        <a className="btn" href={ready.url} target="_blank" rel="noreferrer">
          Ouvrir le PDF
        </a>
        {canShare && (
          <button className="btn" onClick={() => navigator.share({ files: [ready.file], title: ready.filename }).catch(() => undefined)}>
            Partager
          </button>
        )}
      </div>
      <iframe title="Aperçu du PDF" src={ready.url} className="pdf-preview" />
      <p className="small muted" style={{ margin: '8px 0 0' }}>
        Toujours rien ? Ouvre le générateur dans Chrome ou Safari : le navigateur intégré à une application (Instagram, Claude…) peut bloquer les fichiers.
      </p>
    </div>
  );
}
