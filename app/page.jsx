"use client";

import { useMemo, useState } from "react";
import ThemeToggle from "./ThemeToggle";

const TIP_PRESETS = [0, 15, 18, 20];

let nextId = 1;
const uid = () => nextId++;

const money = (cents) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

const toCents = (value) => {
  const n = parseFloat(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};

// Round a list of exact cent amounts so they add up to `target` exactly
// (largest-remainder method), so nobody gets shorted a penny.
function roundToTotal(exact, target) {
  const floors = exact.map(Math.floor);
  let left = target - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, r: v - Math.floor(v) }))
    .sort((a, b) => b.r - a.r);
  for (let k = 0; left > 0 && k < order.length; k++, left--) floors[order[k].i] += 1;
  return floors;
}

export default function Home() {
  const [people, setPeople] = useState([]);
  const [newName, setNewName] = useState("");
  const [mode, setMode] = useState("even");
  const [evenAmount, setEvenAmount] = useState("");
  const [items, setItems] = useState([]);
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [tax, setTax] = useState("");
  const [tipPct, setTipPct] = useState(18);
  const [customTip, setCustomTip] = useState("");

  const addPerson = (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setPeople((p) => [...p, { id: uid(), name }]);
    setNewName("");
  };

  const removePerson = (id) => {
    setPeople((p) => p.filter((x) => x.id !== id));
    setItems((list) => list.map((it) => ({ ...it, shared: it.shared.filter((s) => s !== id) })));
  };

  const addItem = (e) => {
    e.preventDefault();
    const price = toCents(itemPrice);
    if (!price) return;
    setItems((list) => [
      ...list,
      { id: uid(), name: itemName.trim() || `Item ${list.length + 1}`, price, shared: [] },
    ]);
    setItemName("");
    setItemPrice("");
  };

  const toggleShare = (itemId, personId) =>
    setItems((list) =>
      list.map((it) =>
        it.id !== itemId
          ? it
          : {
              ...it,
              shared: it.shared.includes(personId)
                ? it.shared.filter((s) => s !== personId)
                : [...it.shared, personId],
            }
      )
    );

  const tipPercent = tipPct === "custom" ? parseFloat(customTip) || 0 : tipPct;

  const result = useMemo(() => {
    const n = people.length;
    const base = people.map(() => 0); // exact cents, pre-tax/tip

    let subtotal = 0;
    if (mode === "even") {
      subtotal = toCents(evenAmount);
      if (n) base.forEach((_, i) => (base[i] = subtotal / n));
    } else {
      subtotal = items.reduce((s, it) => s + it.price, 0);
      if (n) {
        for (const it of items) {
          // Nobody tagged = shared by everyone.
          const idx = it.shared.length
            ? people.map((p, i) => (it.shared.includes(p.id) ? i : -1)).filter((i) => i >= 0)
            : people.map((_, i) => i);
          idx.forEach((i) => (base[i] += it.price / idx.length));
        }
      }
    }

    const taxCents = toCents(tax);
    const tipCents = Math.round((subtotal * Math.max(tipPercent, 0)) / 100);
    const total = subtotal + taxCents + tipCents;

    const exact = base.map((b) => (subtotal ? b + (b / subtotal) * (taxCents + tipCents) : 0));
    const owed = n && subtotal ? roundToTotal(exact, total) : people.map(() => 0);

    return {
      subtotal,
      taxCents,
      tipCents,
      total,
      perPerson: people.map((p, i) => ({ ...p, base: Math.round(base[i]), owed: owed[i] })),
    };
  }, [people, mode, evenAmount, items, tax, tipPercent]);

  return (
    <main>
      <header>
        <div>
          <h1>Bill Splitter</h1>
          <p>Add who&apos;s paying, enter the bill, and see what everyone owes.</p>
        </div>
        <ThemeToggle />
      </header>

      <div className="grid">
        <div>
          <section className="card">
            <h2>1. Who&apos;s splitting?</h2>
            <form className="row" onSubmit={addPerson}>
              <div>
                <label htmlFor="name">Name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="e.g. Alex"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <button className="primary shrink" type="submit">Add</button>
            </form>
            {people.length ? (
              <div className="chips">
                {people.map((p) => (
                  <span className="chip" key={p.id}>
                    {p.name}
                    <button aria-label={`Remove ${p.name}`} onClick={() => removePerson(p.id)}>×</button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="hint">Add at least one person to get started.</p>
            )}
          </section>

          <section className="card">
            <h2>2. The bill</h2>
            <div className="segmented" role="tablist">
              <button className={mode === "even" ? "on" : ""} onClick={() => setMode("even")}>
                Split evenly
              </button>
              <button className={mode === "items" ? "on" : ""} onClick={() => setMode("items")}>
                By item
              </button>
            </div>

            {mode === "even" ? (
              <div>
                <label htmlFor="sub">Subtotal (before tax &amp; tip)</label>
                <input
                  id="sub"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={evenAmount}
                  onChange={(e) => setEvenAmount(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <form className="row" onSubmit={addItem} style={{ marginBottom: 16 }}>
                  <div>
                    <label htmlFor="iname">Item</label>
                    <input
                      id="iname"
                      type="text"
                      placeholder="e.g. Pizza"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                    />
                  </div>
                  <div style={{ flex: "0 0 120px" }}>
                    <label htmlFor="iprice">Price</label>
                    <input
                      id="iprice"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                    />
                  </div>
                  <button className="primary shrink" type="submit">Add</button>
                </form>

                {items.length === 0 && <p className="empty">No items yet.</p>}
                {items.map((it) => (
                  <div className="item" key={it.id}>
                    <div className="row" style={{ alignItems: "center" }}>
                      <span><strong>{it.name}</strong></span>
                      <span className="shrink">{money(it.price)}</span>
                      <button
                        className="ghost shrink"
                        aria-label={`Remove ${it.name}`}
                        onClick={() => setItems((l) => l.filter((x) => x.id !== it.id))}
                      >
                        Remove
                      </button>
                    </div>
                    {people.length > 0 && (
                      <div className="who">
                        <div className="pills">
                          {people.map((p) => (
                            <button
                              key={p.id}
                              className={`pill ${it.shared.includes(p.id) ? "on" : ""}`}
                              onClick={() => toggleShare(it.id, p.id)}
                            >
                              {p.name}
                            </button>
                          ))}
                        </div>
                        {it.shared.length === 0 && (
                          <p className="hint">Nobody picked — shared by everyone.</p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2>3. Tax &amp; tip</h2>
            <div style={{ marginBottom: 16 }}>
              <label htmlFor="tax">Tax amount ($)</label>
              <input
                id="tax"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
              />
            </div>
            <label>Tip (on subtotal)</label>
            <div className="pills">
              {TIP_PRESETS.map((t) => (
                <button key={t} className={`pill ${tipPct === t ? "on" : ""}`} onClick={() => setTipPct(t)}>
                  {t}%
                </button>
              ))}
              <button
                className={`pill ${tipPct === "custom" ? "on" : ""}`}
                onClick={() => setTipPct("custom")}
              >
                Custom
              </button>
            </div>
            {tipPct === "custom" && (
              <div style={{ marginTop: 12, maxWidth: 160 }}>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  inputMode="decimal"
                  placeholder="%"
                  aria-label="Custom tip percent"
                  value={customTip}
                  onChange={(e) => setCustomTip(e.target.value)}
                />
              </div>
            )}
          </section>
        </div>

        <aside className="sticky">
          <section className="card">
            <h2>Summary</h2>
            <table className="totals">
              <tbody>
                <tr><td>Subtotal</td><td>{money(result.subtotal)}</td></tr>
                <tr><td>Tax</td><td>{money(result.taxCents)}</td></tr>
                <tr><td>Tip ({tipPercent || 0}%)</td><td>{money(result.tipCents)}</td></tr>
                <tr className="sum"><td>Total</td><td>{money(result.total)}</td></tr>
              </tbody>
            </table>
          </section>

          <section className="card">
            <h2>Each person pays</h2>
            {people.length === 0 ? (
              <p className="empty">Add people to see the split.</p>
            ) : result.subtotal === 0 ? (
              <p className="empty">Enter the bill to see the split.</p>
            ) : (
              <div>
                {result.perPerson.map((p) => (
                  <div className="person" key={p.id}>
                    <span>
                      {p.name}
                      {mode === "items" && <small>Items: {money(p.base)}</small>}
                    </span>
                    <strong>{money(p.owed)}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
