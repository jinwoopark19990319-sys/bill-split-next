"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { useAuth } from "./AuthProvider";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function NavBar() {
  const { user, loading } = useAuth();
  const pathname = usePathname();

  // AuthProvider moves people off private pages once the session is gone.
  const logOut = () => supabase.auth.signOut();

  return (
    <nav className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand"><Logo /> SplitSnap</Link>
        {user && (
          <div className="nav-links">
            <Link href="/" className={pathname === "/" ? "active" : ""}>Split</Link>
            <Link href="/history" className={pathname === "/history" ? "active" : ""}>History</Link>
          </div>
        )}
        <div className="nav-right">
          {user && <span className="nav-email" title={user.email}>{user.email}</span>}
          {user && <button onClick={logOut}>Log out</button>}
          {!user && !loading && isSupabaseConfigured && pathname !== "/login" && (
            <Link href="/login">Log in</Link>
          )}
          <ThemeToggle />
        </div>
      </div>
    </nav>
  );
}
