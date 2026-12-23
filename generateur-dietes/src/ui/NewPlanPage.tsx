import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db } from '../db/db';
import { bmi, mifflinBmr, OBJECTIVE_LABELS } from '../engine/targets';
import { EMPTY_OPTIONS, type Objective, type Student } from '../engine/types';
import { generateAll, makeCtx, newDiet, targetsFor } from './dietOps';
import { fmt0, fmt1, todayISO, useFoods, useSettings } from './hooks';
import { INDICATIONS_PLACEHOLDER, IndicationsReading } from './IndicationsReading';
import { go } from './router';

const PHASE_OF = { perte_de_gras: 'deficit', recomposition: 'maintenance', prise_de_masse: 'surplus' } as const;

/** Écran principal : poids + taille + indications -> plan alimentaire prêt à exporter. */
export function NewPlanPage() {
  const foods = useFoods();
  const settings = useSettings();
  const students = useLiveQuery(() => db.students.toArray(), []);
  const [id, setId] = useState<number | null>(null);
  const [f, setF] = useState({ firstName: '', weight: '', height: '', age: '35', sex: 'F' as Student['sex'], sessions: '4', time: '18:00', objective: 'recomposition' as Objective });
  const [text, setText] = useState('');
  const [kcal, setKcal] = useState({ training: '', rest: '' });
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const num = (v: string) => Number(v.replace(',', '.'));

  const existing = students?.find((s) => s.id === id);
  const pick = (v: string) => {
    const s = students?.find((x) => x.id === Number(v));
    setId(s?.id ?? null);
    if (s) setF({ firstName: s.firstName, weight: String(s.weight), height: String(s.height), age: String(s.age), sex: s.sex, sessions: String(s.sessionsPerWeek), time: s.trainingTime, objective: s.objective });
  };

  const weight = num(f.weight);
  const height = num(f.height);
  const age = num(f.age);
  const sessions = Math.min(7, Math.max(0, Math.round(num(f.sessions) || 0)));
  const valid = weight >= 35 && weight <= 250 && height >= 130 && height <= 220 && age >= 14 && age <= 95;

  const draft = useMemo(() => {
    if (!foods || !settings || !valid) return null;
    const student: Student = {
      level: 'Intermédiaire',
      useAdjustedWeight: false,
      options: { ...EMPTY_OPTIONS },
      notes: '',
      createdAt: todayISO(),
      ...existing,
      firstName: f.firstName.trim(),
      weight,
      height,
      age,
      sex: f.sex,
      sessionsPerWeek: sessions,
      trainingTime: f.time || '18:00',
      objective: f.objective,
      phase: existing && existing.objective === f.objective ? existing.phase : PHASE_OF[f.objective],
    };
    const { diet, parsed } = newDiet(student, text, foods, settings, { training: num(kcal.training) || undefined, rest: num(kcal.rest) || undefined });
    return { student, diet, parsed, targets: targetsFor(diet, student, settings) };
  }, [foods, settings, valid, existing, f, weight, height, age, sessions, text, kcal]);

  const generate = async () => {
    if (!draft || !foods || !settings) return;
    if (!f.firstName.trim()) return alert("Indique le prénom de l'élève.");
    if (draft.parsed.dangers.length && !confirm("Une allergie n'a pas été reconnue. Générer quand même ? Tu devras vérifier chaque repas.")) return;
    setBusy(true);
    try {
      const { student, diet, targets } = draft;
      const sid = student.id ?? (await db.students.add({ ...student }));
      if (student.id) await db.students.put(student);
      if (!existing || existing.weight !== weight) await db.weights.add({ studentId: sid, date: todayISO(), weight });
      diet.studentId = sid;
      generateAll(diet, targets, makeCtx(diet, foods, settings));
      const did = await db.diets.add(diet);
      go(`eleve/${sid}/diete/${did}`);
    } finally {
      setBusy(false);
    }
  };

  if (!foods || !settings) return <p className="muted">Chargement…</p>;
  const t = draft?.targets.days;
  const bmr = valid ? mifflinBmr(f.sex, weight, height, age) : 0;

  return (
    <div>
      <div className="page-head">
        <h1>Nouveau plan alimentaire</h1>
      </div>

      <div className="card glow">
        <div className="grid grid-4">
          {students && students.length > 0 && (
            <label className="field" style={{ gridColumn: '1 / -1', maxWidth: 420 }}>
              Élève
              <select value={id ?? ''} onChange={(e) => pick(e.target.value)}>
                <option value="">Nouvelle élève</option>
                {[...students]
                  .sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr'))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label className="field">
            Prénom
            <input value={f.firstName} onChange={(e) => set({ firstName: e.target.value })} />
          </label>
          <label className="field">
            Poids (kg)
            <input inputMode="decimal" value={f.weight} onChange={(e) => set({ weight: e.target.value })} placeholder="ex : 62" />
          </label>
          <label className="field">
            Taille (cm)
            <input inputMode="numeric" value={f.height} onChange={(e) => set({ height: e.target.value })} placeholder="ex : 165" />
          </label>
          <label className="field">
            Âge
            <input inputMode="numeric" value={f.age} onChange={(e) => set({ age: e.target.value })} />
          </label>
          <label className="field">
            Objectif
            <select value={f.objective} onChange={(e) => set({ objective: e.target.value as Objective })}>
              {Object.entries(OBJECTIVE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Séances par semaine
            <input type="number" min={0} max={7} value={f.sessions} onChange={(e) => set({ sessions: e.target.value })} />
          </label>
          <label className="field">
            Heure d'entraînement
            <input type="time" value={f.time} onChange={(e) => set({ time: e.target.value })} />
          </label>
          <label className="field">
            Sexe
            <select value={f.sex} onChange={(e) => set({ sex: e.target.value as Student['sex'] })}>
              <option value="F">Femme</option>
              <option value="H">Homme</option>
            </select>
          </label>
        </div>

        <label className="field" style={{ marginTop: 16, fontSize: 15, color: 'var(--text)' }}>
          Indications pour adapter le plan
          <textarea style={{ minHeight: 110 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={INDICATIONS_PLACEHOLDER} />
        </label>
        {draft && <IndicationsReading p={draft.parsed} />}
      </div>

      {(f.weight || f.height) && !valid && <div className="banner warn">Vérifie le poids (35 à 250 kg), la taille (130 à 220 cm) et l'âge (14 à 95 ans).</div>}

      {draft && t?.training && t.rest && (
        <div className="card">
          <h2>Calories et macros</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Journée</th>
                  <th className="n">Kcal</th>
                  <th className="n">Protéines</th>
                  <th className="n">Glucides</th>
                  <th className="n">Lipides</th>
                </tr>
              </thead>
              <tbody>
                {(['training', 'rest'] as const).map((k) => (
                  <tr key={k}>
                    <td>{k === 'training' ? 'Jour training' : 'Jour repos'}</td>
                    <td className="n">
                      <input
                        className="num-input"
                        inputMode="numeric"
                        aria-label={`Kcal ${k === 'training' ? 'jour training' : 'jour repos'}`}
                        value={kcal[k]}
                        placeholder={String(t[k]!.kcalInput)}
                        onChange={(e) => setKcal({ ...kcal, [k]: e.target.value })}
                      />
                    </td>
                    <td className="n">{t[k]!.p} g</td>
                    <td className="n">{t[k]!.c} g</td>
                    <td className="n">{t[k]!.f} g</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small faint">
            Protéines : {settings.proteinGkg[draft.diet.objective]} g/kg. Les calories sont estimées à partir du poids, de la taille, de l'âge et des séances : écris les
            tiennes pour les remplacer. IMC {fmt1(bmi(weight, height))}, métabolisme de base estimé {fmt0(bmr)} kcal.
          </p>
          {draft.targets.warnings.map((w) => (
            <div key={w} className="banner warn">
              {w}
            </div>
          ))}
          {t.rest.kcalInput < bmr && <div className="banner warn">Le jour repos est sous le métabolisme de base estimé ({fmt0(bmr)} kcal) : c'est très bas, vérifie ce choix.</div>}
          {age < 18 && <div className="banner warn">Élève mineure : fais valider le plan par un médecin ou un diététicien.</div>}
        </div>
      )}

      <button className="btn primary" style={{ fontSize: 17, padding: '13px 26px' }} onClick={generate} disabled={!draft || busy}>
        {busy ? 'Génération…' : 'Générer le plan alimentaire'}
      </button>
      {!draft && <p className="small muted">Entre le poids et la taille pour commencer.</p>}
    </div>
  );
}
