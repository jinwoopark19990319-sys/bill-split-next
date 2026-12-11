"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    const creds = { email: email.trim(), password };
    const { data, error } =
      mode === "signin"
        ? await supabase.auth.signInWithPassword(creds)
        : await supabase.auth.signUp(creds);
    setBusy(false);
    if (error) return setError(error.message);
    // With email confirmation turned off, sign-up returns a session right away.
    // If it doesn't, confirmation is still on in the Supabase dashboard.
    if (mode === "signup" && !data.session) {
      setError("Account created, but Supabase is still asking for email confirmation. Turn off \"Confirm email\" in Supabase (see README).");
    }
    // On success, AuthProvider sees the new session and redirects.
  };

  const isSignup = mode === "signup";

  return (
    <main>
      <section className="card auth-card">
        <h1>{isSignup ? "Create an account" : "Log in"}</h1>
        <p className="hint" style={{ marginBottom: 20 }}>
          {isSignup ? "Sign up to save your splits." : "Log in to save splits and see your history."}
        </p>

        <form onSubmit={submit}>
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div style={{ marginBottom: 18 }}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {isSignup && <p className="hint">At least 6 characters.</p>}
          </div>

          {error && <p className="warn" role="alert" style={{ marginBottom: 14 }}>{error}</p>}

          <button className="primary" type="submit" disabled={busy} style={{ width: "100%" }}>
            {busy ? "Please wait…" : isSignup ? "Sign up" : "Log in"}
          </button>
        </form>

        <p className="hint" style={{ marginTop: 18, textAlign: "center" }}>
          {isSignup ? "Already have an account? " : "New here? "}
          <button
            type="button"
            className="link"
            onClick={() => {
              setMode(isSignup ? "signin" : "signup");
              setError("");
            }}
          >
            {isSignup ? "Log in" : "Create an account"}
          </button>
        </p>
      </section>
    </main>
  );
}
