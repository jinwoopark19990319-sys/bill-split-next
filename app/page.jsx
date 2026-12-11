"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import AssignBySentence from "./AssignBySentence";
import PaymentMessages from "./PaymentMessages";
import ReceiptScanner from "./ReceiptScanner";
import TotalBar from "./TotalBar";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { money } from "../lib/money";
import { colorClass, nextColor } from "../lib/colors";

// Keeps the current split while people visit other pages, log in or reload.
// It lasts until the tab is closed or they press Start over.
const DRAFT_KEY = "splitsnap-draft";
// Set when a guest presses "Log in to save", so the split is saved right after.
const SAVE_AFTER_LOGIN_KEY = "splitsnap-save-after-login";

const TIP_PRESETS = [0, 15, 18, 20];

let nextId = 1;
const uid = () => nextId++;

const toCents = (value) => {
  const n = parseFloat(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};

const toText = (cents) => (cents / 100).toFixed(2);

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
  const { user, loading } = useAuth();
  const router = useRouter();
  const formRef = useRef(null);
  const slipRef = useRef(null);
  const [people, setPeople] = useState([]);
  const [newName, setNewName] = useState("");
  const [mode, setMode] = useState("items");
  const [evenAmount, setEvenAmount] = useState("");
  const [items, setItems] = useState([]);
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [tax, setTax] = useState("");
  const [tipPct, setTipPct] = useState(18);
  const [customTip, setCustomTip] = useState("");
  const [tipAmount, setTipAmount] = useState("");
  const [receipt, setReceipt] = useState(null); // { subtotal, tipFound, merchant } from the last scan
  const [title, setTitle] = useState("");
  const [saveState, setSaveState] = useState({ status: "idle", message: "" });
  const [restored, setRestored] = useState(false);
  const saveRef = useRef(null);
  // Saved counts only for the account it was saved to.
  const savedBy = saveState.status === "saved" ? saveState.userId : null;
  const saved = Boolean(user && savedBy === user.id);

  // Bring back the split from before they left this page.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      nextId = Math.max(nextId, ...[...d.people, ...d.items].map((x) => x.id + 1));
      setPeople(d.people);
      setItems(d.items);
      setMode(d.mode);
      setEvenAmount(d.evenAmount);
      setTax(d.tax);
      setTipPct(d.tipPct);
      setCustomTip(d.customTip);
      setTipAmount(d.tipAmount);
      setReceipt(d.receipt);
      setTitle(d.title);
      if (d.savedBy) setSaveState({ status: "saved", message: "", userId: d.savedBy });
    } catch {
    } finally {
      setRestored(true);
    }
  }, []);

  // Wait for the restore above, or the empty first render would overwrite the draft.
  useEffect(() => {
    if (!restored) return;
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ people, items, mode, evenAmount, tax, tipPct, customTip, tipAmount, receipt, title, savedBy })
      );
    } catch {}
  }, [restored, people, items, mode, evenAmount, tax, tipPct, customTip, tipAmount, receipt, title, savedBy]);

  const addPerson = (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setPeople((p) => [...p, { id: uid(), name, color: nextColor(p) }]);
    setNewName("");
  };

  const removePerson = (id) => {
    setPeople((p) => p.filter((x) => x.id !== id));
    setItems((list) => list.map((it) => ({ ...it, shared: it.shared.filter((s) => s !== id) })));
  };

  // Fill in the bill from a scanned receipt. Everything stays editable.
  const applyScan = (scan) => {
    // Receipts without a subtotal line: work it out from the total.
    const subtotal =
      scan.subtotal ?? (scan.total !== null ? scan.total - (scan.tax ?? 0) - (scan.tip ?? 0) : null);
    setMode("items");
    setItems(
      scan.items.map((it) => ({ id: uid(), name: it.name, price: it.price, priceText: toText(it.price), shared: [] }))
    );
    setTax(scan.tax ? toText(scan.tax) : "");
    if (scan.tip) {
      setTipPct("amount");
      setTipAmount(toText(scan.tip));
    } else if (receipt?.tipFound) {
      setTipPct(18); // don't carry over the tip from the previous receipt
      setTipAmount("");
    }
    // Name the split after the restaurant, unless the user typed their own name.
    setTitle((t) => (!t || t === receipt?.merchant ? scan.merchant || "" : t));
    setReceipt({ subtotal, tipFound: Boolean(scan.tip), merchant: scan.merchant });
    markDirty();
    formRef.current?.scrollIntoView();
  };

  const editItem = (id, changes) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...changes } : it)));

  // changes: { [itemId]: [personId, ...] }. Items that aren't in it stay as they are.
  const applyAssignments = (changes) =>
    setItems((list) => list.map((it) => (changes[it.id] ? { ...it, shared: changes[it.id] } : it)));

  const addItem = (e) => {
    e.preventDefault();
    const price = toCents(itemPrice);
    if (!price) return;
    setItems((list) => [
      ...list,
      { id: uid(), name: itemName.trim() || `Item ${list.length + 1}`, price, priceText: toText(price), shared: [] },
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

  const chosenTipPercent = tipPct === "custom" ? Math.max(parseFloat(customTip) || 0, 0) : tipPct;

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
    const tipCents = tipPct === "amount" ? toCents(tipAmount) : Math.round((subtotal * chosenTipPercent) / 100);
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
  }, [people, mode, evenAmount, items, tax, tipPct, tipAmount, chosenTipPercent]);

  // For a dollar tip, work out the percent so the summary and history can show it.
  const tipPercent =
    tipPct !== "amount"
      ? chosenTipPercent
      : result.subtotal
        ? Math.min(Math.round((result.tipCents / result.subtotal) * 10000) / 100, 999.99)
        : 0;

  // Who had what, for the payment messages. Nobody tagged = shared by everyone.
  const itemsOf = (personId) =>
    mode !== "items"
      ? []
      : items
          .filter((it) => it.price > 0 && (!it.shared.length || it.shared.includes(personId)))
          .map((it) => ({ name: it.name || "an item", shared: (it.shared.length || people.length) > 1 }));

  // How far the items are from the subtotal printed on the receipt.
  const gap = mode === "items" && receipt && receipt.subtotal !== null ? result.subtotal - receipt.subtotal : 0;

  const canSave = isSupabaseConfigured && !loading && people.length > 0 && result.subtotal > 0 && saveState.status !== "saving";

  const saveSplit = async () => {
    if (!canSave) return;
    if (!user) {
      try {
        sessionStorage.setItem(SAVE_AFTER_LOGIN_KEY, "1");
      } catch {}
      router.push("/login");
      return;
    }
    setSaveState({ status: "saving", message: "" });
    const nameOf = Object.fromEntries(people.map((p) => [p.id, p.name]));
    const { error } = await supabase.from("splits").insert({
      title: title.trim() || null,
      mode,
      subtotal_cents: result.subtotal,
      tax_cents: result.taxCents,
      tip_percent: tipPercent || 0,
      tip_cents: result.tipCents,
      total_cents: result.total,
      people: result.perPerson.map((p) => ({ name: p.name, owed_cents: p.owed })),
      items:
        mode === "items"
          ? items.map((it) => ({
              name: it.name,
              price_cents: it.price,
              shared_by: it.shared.map((id) => nameOf[id]),
            }))
          : [],
    });
    if (error) {
      setSaveState({ status: "error", message: error.message });
    } else {
      setSaveState({ status: "saved", message: "", userId: user.id });
    }
  };

  // Finish the save a guest asked for before logging in. The flag is cleared
  // first, so it saves once, and not at all if they came back without logging in.
  useEffect(() => {
    if (!restored || loading) return;
    let wanted = false;
    try {
      wanted = sessionStorage.getItem(SAVE_AFTER_LOGIN_KEY) === "1";
      sessionStorage.removeItem(SAVE_AFTER_LOGIN_KEY);
    } catch {}
    if (!wanted || !user) return;
    saveSplit();
    saveRef.current?.scrollIntoView({ block: "center" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored, loading, user]);

  const startOver = () => {
    if (!saved && !window.confirm("Clear this split and start over?")) return;
    setPeople([]);
    setNewName("");
    setMode("items");
    setEvenAmount("");
    setItems([]);
    setItemName("");
    setItemPrice("");
    setTax("");
    setTipPct(18);
    setCustomTip("");
    setTipAmount("");
    setReceipt(null);
    setTitle("");
    setSaveState({ status: "idle", message: "" });
  };

  // Any edit after saving clears the "Saved" note so it never looks stale.
  const markDirty = () => saveState.status === "saved" && setSaveState({ status: "idle", message: "" });

  const hasBill = result.subtotal > 0;

  return (
    <main className="split-page">
      <div className="hero">
        <div className="hero-inner">
          <div>
            <h1>Scan the receipt. Everyone pays for what they had.</h1>
            <p>Tax and tip are shared fairly, down to the cent. No account needed.</p>
          </div>
          <ReceiptScanner hasItems={items.length > 0} onScan={applyScan} />
        </div>
      </div>

      <div className="grid">
        <div className="sheet" ref={formRef} onInput={markDirty} onClick={markDirty}>
          <section>
            <div className="section-head">
              <h2>Who&apos;s splitting?</h2>
              {(people.length > 0 || items.length > 0 || evenAmount) && (
                <button type="button" className="link" onClick={startOver}>Start over</button>
              )}
            </div>
            <form className="row" onSubmit={addPerson}>
              <div>
                <label htmlFor="name">Name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="e.g. Alex"
                  autoComplete="off"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <button className="primary shrink" type="submit">Add</button>
            </form>
            {people.length ? (
              <div className="chips">
                {people.map((p) => (
                  <span className={`mark chip ${colorClass(p.color)}`} key={p.id}>
                    {p.name}
                    <button aria-label={`Remove ${p.name}`} onClick={() => removePerson(p.id)}>×</button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="hint">Add everyone at the table, including you.</p>
            )}
          </section>

          <section>
            <div className="section-head">
              <h2>The bill</h2>
              <div className="segmented" role="group" aria-label="How to split">
                <button aria-pressed={mode === "items"} onClick={() => setMode("items")}>By item</button>
                <button aria-pressed={mode === "even"} onClick={() => setMode("even")}>Evenly</button>
              </div>
            </div>

            {mode === "even" ? (
              <div>
                <label htmlFor="sub">Subtotal, before tax and tip ($)</label>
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
                {receipt && items.length > 0 && (
                  gap !== 0 ? (
                    <div className="notice bad" role="alert">
                      <strong>The items don&apos;t match the receipt.</strong> They add up to{" "}
                      {money(result.subtotal)}, but the receipt&apos;s subtotal is {money(receipt.subtotal)} (
                      {money(Math.abs(gap))} {gap > 0 ? "too much" : "missing"}). Check the names and prices below.
                      <button type="button" className="link" onClick={() => setReceipt({ ...receipt, subtotal: null })}>
                        My items are right
                      </button>
                    </div>
                  ) : receipt.subtotal !== null ? (
                    <p className="notice good">The items match the receipt&apos;s subtotal of {money(receipt.subtotal)}.</p>
                  ) : (
                    <p className="notice">Check the prices below against your receipt.</p>
                  )
                )}

                {items.length > 0 && people.length > 0 && (
                  <AssignBySentence people={people} items={items} onApply={applyAssignments} />
                )}

                {items.length === 0 && (
                  <p className="empty">Scan a receipt to fill this in, or add items yourself.</p>
                )}
                {items.map((it) => (
                  <div className="item" key={it.id}>
                    <div className="row item-edit">
                      <input
                        type="text"
                        aria-label="Item name"
                        value={it.name}
                        onChange={(e) => editItem(it.id, { name: e.target.value })}
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        className="item-price"
                        aria-label={`Price of ${it.name}`}
                        value={it.priceText}
                        onChange={(e) => editItem(it.id, { priceText: e.target.value, price: toCents(e.target.value) })}
                      />
                      <button
                        className="ghost shrink"
                        aria-label={`Remove ${it.name}`}
                        onClick={() => setItems((l) => l.filter((x) => x.id !== it.id))}
                      >
                        ×
                      </button>
                    </div>
                    {people.length > 0 && (
                      <div className="pills who" role="group" aria-label={`Who had ${it.name}`}>
                        {people.map((p) => (
                          <button
                            key={p.id}
                            className={`pill ${colorClass(p.color)} ${it.shared.includes(p.id) ? "on" : ""}`}
                            aria-pressed={it.shared.includes(p.id)}
                            onClick={() => toggleShare(it.id, p.id)}
                          >
                            {p.name}
                          </button>
                        ))}
                        {it.shared.length === 0 && people.length > 1 && (
                          <span className="everyone">Shared by everyone</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                <form className="row add-item" onSubmit={addItem}>
                  <div>
                    <label htmlFor="iname">Add an item</label>
                    <input
                      id="iname"
                      type="text"
                      placeholder="e.g. Pizza"
                      autoComplete="off"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                    />
                  </div>
                  <div className="price-field">
                    <label htmlFor="iprice">Price ($)</label>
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
                  <button className="shrink" type="submit">Add</button>
                </form>
              </div>
            )}
          </section>

          <section>
            <h2>Tax and tip</h2>
            <div className="tax-field">
              <label htmlFor="tax">Tax ($)</label>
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
            <p className="field-label" id="tip-label">Tip, on the subtotal</p>
            <div className="pills" role="group" aria-labelledby="tip-label">
              {[
                ...TIP_PRESETS.map((t) => [t, t ? `${t}%` : "No tip"]),
                ["custom", "Other %"],
                ["amount", "$ amount"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  className={`pill ${tipPct === value ? "on" : ""}`}
                  aria-pressed={tipPct === value}
                  onClick={() => setTipPct(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {tipPct === "amount" && (
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                className="tip-input"
                aria-label="Tip in dollars"
                value={tipAmount}
                onChange={(e) => setTipAmount(e.target.value)}
              />
            )}
            {tipPct === "custom" && (
              <input
                type="number"
                min="0"
                step="0.5"
                inputMode="decimal"
                placeholder="%"
                className="tip-input"
                aria-label="Tip percent"
                value={customTip}
                onChange={(e) => setCustomTip(e.target.value)}
              />
            )}
            {mode === "items" && receipt && (
              <p className="hint">
                {receipt.tipFound
                  ? "Your receipt already includes a tip, so it's filled in above."
                  : "No tip on your receipt. Pick one above."}
              </p>
            )}
          </section>
        </div>

        <aside>
          <section className="slip" ref={slipRef} aria-label="The split">
            <h2>{title.trim() || "Each person pays"}</h2>
            {people.length === 0 || !hasBill ? (
              <p className="empty">
                {people.length ? "Add the bill to see what each person pays." : "Add people to see what each person pays."}
              </p>
            ) : (
              <ul className="shares">
                {result.perPerson.map((p) => (
                  <li key={p.id}>
                    <span>
                      <span className={`mark ${colorClass(p.color)}`}>{p.name}</span>
                      {mode === "items" && (
                        <small>
                          {itemsOf(p.id).map((it) => (it.shared ? `${it.name} (shared)` : it.name)).join(", ") || "No items"}
                        </small>
                      )}
                    </span>
                    <strong>{money(p.owed)}</strong>
                  </li>
                ))}
              </ul>
            )}
            <table className="totals">
              <tbody>
                <tr><td>Subtotal</td><td>{money(result.subtotal)}</td></tr>
                <tr><td>Tax</td><td>{money(result.taxCents)}</td></tr>
                <tr><td>Tip ({tipPercent || 0}%)</td><td>{money(result.tipCents)}</td></tr>
                <tr className="sum"><td>Total</td><td>{money(result.total)}</td></tr>
              </tbody>
            </table>
          </section>

          <div className="sheet">
            {people.length > 1 && hasBill && (
              <section>
                <h2>Ask for payment</h2>
                <PaymentMessages
                  people={result.perPerson.map((p) => ({ ...p, items: itemsOf(p.id) }))}
                  bill={{ title: title.trim(), total: result.total, tax: result.taxCents, tip: result.tipCents }}
                />
              </section>
            )}

            <section ref={saveRef}>
              <h2>Save to history</h2>
              <label htmlFor="title">Restaurant or event (optional)</label>
              <input
                id="title"
                type="text"
                placeholder="e.g. Friday dinner"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  markDirty();
                }}
              />
              <button className="primary wide" onClick={saveSplit} disabled={!canSave || saved}>
                {saveState.status === "saving" ? "Saving…" : saved ? "Saved" : user || loading ? "Save" : "Log in to save"}
              </button>
              {!isSupabaseConfigured ? (
                <p className="hint">Saving isn&apos;t available right now. You can still split the bill.</p>
              ) : !people.length || !hasBill ? (
                <p className="hint">Add people and a bill amount to save.</p>
              ) : !user && !loading ? (
                <p className="hint">You only need an account to save. Your split is saved as soon as you log in.</p>
              ) : null}
              {saved && (
                <p className="ok" role="status">
                  Saved. <Link href="/history">View history</Link>
                </p>
              )}
              {saveState.status === "error" && (
                <p className="warn" role="alert">Couldn&apos;t save: {saveState.message}</p>
              )}
            </section>
          </div>
        </aside>
      </div>

      <TotalBar targetRef={slipRef} people={result.perPerson} total={hasBill ? result.total : 0} />
    </main>
  );
}
