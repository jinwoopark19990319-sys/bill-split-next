"use client";

import { useEffect, useId, useRef, useState } from "react";
import { money } from "../lib/money";
import { colorClass } from "../lib/colors";
import { requestMessage, summaryMessage } from "../lib/messages";

// Messages the payer can copy into Venmo, Zelle or a group chat.
// bill: { title, total, tax, tip }, people: [{ id, name, owed, items }], amounts in cents.
export default function PaymentMessages({ people, bill }) {
  const [payerId, setPayerId] = useState(null);
  const [copied, setCopied] = useState(null);
  const [error, setError] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const timer = useRef(null);
  const selectId = useId();

  useEffect(() => {
    setCanShare(typeof navigator.share === "function");
    return () => clearTimeout(timer.current);
  }, []);

  const payer = people.find((p) => p.id === payerId) ?? people[0];
  const others = people.filter((p) => p !== payer && p.owed > 0);
  const summary = summaryMessage(payer, others, bill);

  const copy = async (key, text) => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setError(false);
      setCopied(key);
      timer.current = setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
      setError(true);
    }
  };

  // Closing the share sheet also rejects, so there is nothing to report.
  const share = () => navigator.share({ text: summary }).catch(() => {});

  return (
    <div className="messages">
      <label htmlFor={selectId}>Who paid the bill?</label>
      <select id={selectId} value={payer.id} onChange={(e) => setPayerId(Number(e.target.value))}>
        {people.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>

      {others.length === 0 ? (
        <p className="hint">Nobody owes {payer.name} anything.</p>
      ) : (
        <>
          <ul>
            {others.map((p) => {
              const text = requestMessage(p, bill);
              return (
                <li key={p.id}>
                  <div className="message-head">
                    <span>
                      <span className={`mark ${colorClass(p.color)}`}>{p.name}</span> owes {payer.name} {money(p.owed)}
                    </span>
                    <button type="button" aria-label={`Copy message for ${p.name}`} onClick={() => copy(p.id, text)}>
                      {copied === p.id ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="message-text">{text}</p>
                </li>
              );
            })}
          </ul>
          <div className="message-all">
            <button type="button" onClick={() => copy("all", summary)}>
              {copied === "all" ? "Copied" : "Copy group summary"}
            </button>
            {canShare && <button type="button" className="primary" onClick={share}>Share</button>}
          </div>
        </>
      )}
      <p className="visually-hidden" role="status">{copied !== null ? "Message copied" : ""}</p>
      {error && <p className="warn" role="alert">Couldn&apos;t copy. Select the text above and copy it yourself.</p>}
    </div>
  );
}
