"use client";

import { useState } from "react";
import { colorClass } from "../lib/colors";

// Lets the user write who had what. Claude's reading is shown first and only
// changes the bill after the user presses Apply.
export default function AssignBySentence({ people, items, onApply }) {
  const [sentence, setSentence] = useState("");
  const [speakerId, setSpeakerId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [applied, setApplied] = useState(false);

  // The first person added is usually the one holding the phone.
  const speaker = people.find((p) => p.id === speakerId) ?? people[0];

  const submit = async (e) => {
    e.preventDefault();
    if (!sentence.trim() || busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    setApplied(false);
    try {
      const res = await fetch("/api/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sentence,
          people: people.map((p) => p.name),
          items: items.map((it) => it.name),
          speaker: people.indexOf(speaker),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(data?.error || "That didn't work. Try again, or tap the names under each item.");
        return;
      }
      // Remember ids, not positions, in case the lists change before Apply.
      setResult({
        rows: data.assignments.map((a) => ({
          itemId: items[a.item].id,
          personIds: a.people.map((n) => people[n].id),
        })),
        unknownNames: data.unknownNames,
        note: data.note,
      });
    } catch {
      setError("Couldn't connect. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  };

  // Skip anything removed since Claude answered.
  const rows = (result?.rows ?? [])
    .map((row) => ({
      item: items.find((it) => it.id === row.itemId),
      who: people.filter((p) => row.personIds.includes(p.id)),
    }))
    .filter((row) => row.item && row.who.length);

  const apply = () => {
    onApply(Object.fromEntries(rows.map((r) => [r.item.id, r.who.map((p) => p.id)])));
    setResult(null);
    setSentence("");
    setApplied(true);
  };

  return (
    <div className="assign">
      <form onSubmit={submit}>
        <label htmlFor="who-had-what">Write who had what</label>
        <textarea
          id="who-had-what"
          rows={2}
          maxLength={1000}
          placeholder="e.g. Mina and I shared the nachos, Jake had the burger"
          value={sentence}
          onChange={(e) => {
            setSentence(e.target.value);
            setApplied(false);
          }}
        />
        <div className="assign-controls">
          <label>
            “I” means
            <select value={speaker.id} onChange={(e) => setSpeakerId(Number(e.target.value))}>
              {people.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <button className="primary" type="submit" disabled={busy || !sentence.trim()}>
            {busy ? "Working it out…" : "Assign items"}
          </button>
        </div>
      </form>

      {error && <p className="warn" role="alert">{error}</p>}
      {applied && <p className="ok" role="status">Done. You can still tap names below to change anything.</p>}

      {result && (
        <div className="assign-result" role="status">
          <h3>{rows.length ? "Does this look right?" : "No items matched. Try using the names on the bill."}</h3>
          {rows.length > 0 && (
            <ul>
              {rows.map((r) => (
                <li key={r.item.id}>
                  <span>{r.item.name}</span>
                  <span className="assign-who">
                    {r.who.map((p) => (
                      <span key={p.id} className={`mark ${colorClass(p.color)}`}>{p.name}</span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {result.unknownNames.length > 0 && (
            <p className="warn">
              Not on your list: {result.unknownNames.join(", ")}. Add them under “Who’s splitting?”, then try again.
            </p>
          )}
          {result.note && <p className="hint">{result.note}</p>}
          <div className="assign-controls">
            <button type="button" onClick={() => setResult(null)}>Cancel</button>
            {rows.length > 0 && <button type="button" className="primary" onClick={apply}>Apply</button>}
          </div>
        </div>
      )}
    </div>
  );
}
