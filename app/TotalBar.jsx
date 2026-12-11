"use client";

import { useEffect, useState } from "react";
import { money } from "../lib/money";
import { colorClass } from "../lib/colors";

// On phones the result is far below the form, so this keeps it in view.
// It hides once the receipt itself is on screen.
export default function TotalBar({ targetRef, people, total }) {
  const [reached, setReached] = useState(false);

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) =>
      setReached(entry.isIntersecting || entry.boundingClientRect.top < 0)
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [targetRef]);

  if (reached || !total) return null;

  return (
    <button type="button" className="total-bar" onClick={() => targetRef.current.scrollIntoView()}>
      <span className="total-bar-sum">
        <small>Total</small>
        <strong>{money(total)}</strong>
      </span>
      <span className="total-bar-people">
        {people.length
          ? people.map((p) => (
              <span key={p.id} className={`mark ${colorClass(p.color)}`}>{p.name} {money(p.owed)}</span>
            ))
          : "Add people to split it"}
      </span>
    </button>
  );
}
