"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { money } from "../../lib/money";
import { colorClass } from "../../lib/colors";
import PaymentMessages from "../PaymentMessages";

const formatDate = (iso) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

// Saved splits store names, so match items to people by name.
const peopleOf = (split) =>
  split.people.map((p, id) => ({
    id,
    name: p.name,
    color: id,
    owed: p.owed_cents,
    items: (split.items ?? [])
      .filter((it) => it.price_cents > 0 && (!it.shared_by?.length || it.shared_by.includes(p.name)))
      .map((it) => ({ name: it.name || "an item", shared: (it.shared_by?.length || split.people.length) > 1 })),
  }));

export default function HistoryPage() {
  const [splits, setSplits] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    // Row level security limits this to the logged-in user's own splits.
    supabase
      .from("splits")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setSplits(data);
      });
  }, []);

  const remove = async (id) => {
    if (!window.confirm("Delete this split from your history?")) return;
    const { error } = await supabase.from("splits").delete().eq("id", id);
    if (error) return setError(error.message);
    setSplits((list) => list.filter((s) => s.id !== id));
  };

  return (
    <main>
      <header>
        <div>
          <h1>History</h1>
          <p>Every split you&apos;ve saved, newest first.</p>
        </div>
      </header>

      {error && <p className="warn" role="alert">Couldn&apos;t load history: {error}</p>}

      {splits === null && !error && <p className="empty">Loading…</p>}

      {splits?.length === 0 && (
        <section className="card">
          <p className="empty" style={{ margin: 0 }}>
            No saved splits yet. <Link href="/">Split a bill</Link> and press Save.
          </p>
        </section>
      )}

      {splits?.map((s) => {
        const isOpen = open === s.id;
        return (
          <section className="card history-card" key={s.id}>
            <div className="history-head">
              <div>
                <h2>{s.title || `${s.people.length}-way split`}</h2>
                <p className="hint" style={{ margin: 0 }}>
                  {formatDate(s.created_at)}, split {s.mode === "items" ? "by item" : "evenly"} between{" "}
                  {s.people.map((p) => p.name).join(", ")}
                </p>
              </div>
              <strong className="history-total">{money(s.total_cents)}</strong>
            </div>

            <div className="history-actions">
              <button onClick={() => setOpen(isOpen ? null : s.id)}>
                {isOpen ? "Hide details" : "Show details"}
              </button>
              <button className="ghost" onClick={() => remove(s.id)}>Delete</button>
            </div>

            {isOpen && (
              <div className="history-detail">
                <div>
                  <h3>Each person&apos;s share</h3>
                  {s.people.map((p, i) => (
                    <div className="person" key={i}>
                      <span className={`mark ${colorClass(i)}`}>{p.name}</span>
                      <strong>{money(p.owed_cents)}</strong>
                    </div>
                  ))}
                </div>
                <div>
                  <h3>Bill</h3>
                  <table className="totals">
                    <tbody>
                      {s.items?.map((it, i) => (
                        <tr key={i}>
                          <td>
                            {it.name}
                            <small className="hint" style={{ display: "block", margin: 0 }}>
                              {it.shared_by?.length ? it.shared_by.join(", ") : "Everyone"}
                            </small>
                          </td>
                          <td>{money(it.price_cents)}</td>
                        </tr>
                      ))}
                      <tr><td>Subtotal</td><td>{money(s.subtotal_cents)}</td></tr>
                      <tr><td>Tax</td><td>{money(s.tax_cents)}</td></tr>
                      <tr><td>Tip ({Number(s.tip_percent)}%)</td><td>{money(s.tip_cents)}</td></tr>
                      <tr className="sum"><td>Total</td><td>{money(s.total_cents)}</td></tr>
                    </tbody>
                  </table>
                </div>
                {s.people.length > 1 && (
                  <div className="history-messages">
                    <h3>Ask for payment</h3>
                    <PaymentMessages
                      people={peopleOf(s)}
                      bill={{ title: s.title, total: s.total_cents, tax: s.tax_cents, tip: s.tip_cents }}
                    />
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </main>
  );
}
