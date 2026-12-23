import type { ParsedIndications } from '../engine/indications';

/** Ce que le générateur a compris des indications (et surtout ce qu'il n'a pas compris). */
export function IndicationsReading({ p }: { p: ParsedIndications }) {
  if (!p.understood.length && !p.notApplied.length && !p.unknown.length && !p.dangers.length) return null;
  return (
    <div style={{ marginTop: 10 }} aria-live="polite">
      {p.dangers.map((d) => (
        <div key={d} className="banner danger">
          <strong>⚠ Allergie non reconnue : « {d} ».</strong> Le générateur ne la prend pas en compte. Ajoute l'aliment dans « Aliments refusés » ou vérifie chaque
          repas avant d'envoyer le plan.
        </div>
      ))}
      {p.understood.length > 0 && (
        <div className="row" style={{ gap: 6 }}>
          <span className="small muted">Compris :</span>
          {p.understood.map((u) => (
            <span key={u} className="pill neon">
              ✓ {u}
            </span>
          ))}
        </div>
      )}
      {p.notApplied.map((n) => (
        <p key={n} className="small" style={{ color: 'var(--warn)', margin: '8px 0 0' }}>
          Non appliqué. {n}
        </p>
      ))}
      {p.unknown.length > 0 && (
        <p className="small" style={{ color: 'var(--warn)', margin: '8px 0 0' }}>
          Non compris, donc sans effet : {p.unknown.map((u) => `« ${u} »`).join(', ')}.
        </p>
      )}
    </div>
  );
}

export const INDICATIONS_PLACEHOLDER =
  "ex : n'aime pas le saumon ni les brocolis, sans lactose, préfère le riz, 1900 kcal les jours d'entraînement, dîner léger, s'entraîne à 12h";
