import { MAX_MEDS, type Card, type Medicine } from '../lib/storage'

interface Props { card: Card; easy: boolean; onChange: (c: Card) => void; onPdf: () => void; busy: boolean }

export function MyCard({ card, easy, onChange, onPdf, busy }: Props) {
  const set = <K extends keyof Card>(k: K, v: Card[K]) => onChange({ ...card, [k]: v })
  const setMed = (i: number, k: keyof Medicine, v: string) => set('meds', card.meds.map((m, j) => (j === i ? { ...m, [k]: v } : m)))
  return (
    <section className="card" aria-labelledby="h-card">
      <h2 id="h-card"><span className="step">6</span> {easy ? 'My details for the hospital' : 'My details for the hospital'}</h2>
      <p className="sub">{easy ? 'Fill this in and print it. Take it to your pre-assessment.' : 'Pre-assessment staff ask for these details. Fill them in once, print the card and take it with you. It stays on this device.'}</p>

      <h3 id="h-meds">{easy ? 'My medicines' : 'Medicines I take'}</h3>
      <p className="hint">{easy ? 'Include tablets, inhalers, injections, creams and things you buy. Bring the boxes too.' : 'Include prescribed medicines, inhalers, injections, creams, eye drops, and anything you buy yourself such as supplements. Bring the boxes too.'}</p>
      {card.meds.length > 0 && (
        <table className="meds" aria-labelledby="h-meds">
          <thead><tr><th scope="col">Medicine</th><th scope="col">Strength or dose</th><th scope="col">When I take it</th><th scope="col"><span className="vh">Remove</span></th></tr></thead>
          <tbody>
            {card.meds.map((m, i) => (
              <tr key={i}>
                <td><input aria-label={`Medicine ${i + 1}`} value={m.name} maxLength={80} onChange={(e) => setMed(i, 'name', e.target.value)} placeholder="Name" /></td>
                <td><input aria-label={`Strength or dose ${i + 1}`} value={m.dose} maxLength={60} onChange={(e) => setMed(i, 'dose', e.target.value)} placeholder="e.g. 5mg" /></td>
                <td><input aria-label={`When I take medicine ${i + 1}`} value={m.when} maxLength={60} onChange={(e) => setMed(i, 'when', e.target.value)} placeholder="e.g. every morning" /></td>
                <td><button type="button" className="rm" onClick={() => set('meds', card.meds.filter((_, j) => j !== i))} aria-label={`Remove medicine ${i + 1}`}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button type="button" className="btn secondary" disabled={card.meds.length >= MAX_MEDS} onClick={() => set('meds', [...card.meds, { name: '', dose: '', when: '' }])}>+ Add a medicine</button>

      <div className="card-grid">
        <div>
          <label className="f" htmlFor="allg">{easy ? 'Allergies' : 'Allergies and what happens'}</label>
          <textarea id="allg" rows={2} maxLength={300} value={card.allergies} disabled={card.noAllergies} onChange={(e) => set('allergies', e.target.value)} placeholder="For example: penicillin – rash" />
          <label className="inl"><input type="checkbox" checked={card.noAllergies} onChange={(e) => onChange({ ...card, noAllergies: e.target.checked, allergies: e.target.checked ? '' : card.allergies })} /> {easy ? 'I have no allergies I know of' : 'No known allergies'}</label>
        </div>
        <div><label className="f" htmlFor="cond">{easy ? 'Other health problems' : 'Other health conditions the team should know about'}</label><textarea id="cond" rows={2} maxLength={400} value={card.conditions} onChange={(e) => set('conditions', e.target.value)} /></div>
        <div><label className="f" htmlFor="acc">{easy ? 'Help I need' : 'Access or support needs'}</label><textarea id="acc" rows={2} maxLength={300} value={card.access} onChange={(e) => set('access', e.target.value)} placeholder="For example: wheelchair user, hard of hearing, learning disability, need a carer with me" /></div>
        <div><label className="f" htmlFor="lang">{easy ? 'Do you need an interpreter? Which language?' : 'Interpreter needed (language)'}</label><input id="lang" value={card.language} maxLength={60} onChange={(e) => set('language', e.target.value)} placeholder="Leave blank if not needed" /></div>
        <div><label className="f" htmlFor="ctc">{easy ? 'Someone to contact' : 'Next of kin or carer (name and phone)'}</label><input id="ctc" value={card.contact} maxLength={160} onChange={(e) => set('contact', e.target.value)} /></div>
        <div><label className="f" htmlFor="unav">{easy ? 'Dates I cannot come in' : 'Dates I am not available'}</label><input id="unav" value={card.unavailable} maxLength={200} onChange={(e) => set('unavailable', e.target.value)} placeholder="For example: 3–17 March (holiday)" /></div>
      </div>
      <p className="hint">Your name, date of birth and NHS number are left blank on the printed card for you to write in by hand, so they are never stored here.</p>
      <div className="actions"><button type="button" className="btn" onClick={onPdf} disabled={busy}>{busy ? 'Creating PDF…' : 'Print or download my hospital card (PDF)'}</button></div>
    </section>
  )
}
