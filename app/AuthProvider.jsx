"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

const AuthContext = createContext({ user: null, loading: true });
export const useAuth = () => useContext(AuthContext);

// Splitting a bill works without an account. Only saved history needs one.
const PRIVATE_PATHS = ["/history"];
const LOGIN_PATH = "/login";

// Where to go after logging in. Only known pages are allowed, so a crafted
// link can't send someone to another site.
const nextPath = () => {
  const next = new URLSearchParams(window.location.search).get("next");
  return PRIVATE_PATHS.includes(next) ? next : "/";
};

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const isPrivate = PRIVATE_PATHS.includes(pathname);
  const isLogin = pathname === LOGIN_PATH;

  // Send signed-out people from private pages to /login, and signed-in people away from it.
  useEffect(() => {
    if (loading || !isSupabaseConfigured) return;
    if (!user && isPrivate) router.replace(`${LOGIN_PATH}?next=${pathname}`);
    if (user && isLogin) router.replace(nextPath());
  }, [user, loading, isPrivate, isLogin, pathname, router]);

  if (!isSupabaseConfigured && (isPrivate || isLogin)) {
    return (
      <main>
        <section className="card" style={{ maxWidth: 560, margin: "40px auto" }}>
          <h2>Supabase isn&apos;t set up yet</h2>
          <p className="hint">
            Copy <code>.env.example</code> to <code>.env.local</code>, fill in your Supabase project URL and
            anon key, then restart <code>npm run dev</code>. See <code>README.md</code> for the full steps.
          </p>
        </section>
      </main>
    );
  }

  // Avoid flashing protected content before the redirect happens.
  const ready = isPrivate ? !loading && !!user : isLogin ? !loading && !user : true;

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {ready ? children : <main><p className="empty">Loading…</p></main>}
    </AuthContext.Provider>
  );
}
