import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import { getBlockedAccountByEmail, updateUserStreak } from "../lib/db";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u?.email) {
        const blocked = await getBlockedAccountByEmail(u.email).catch(() => null);
        if (blocked?.blocked) {
          await signOut(auth).catch(() => {});
          setUser(null);
          setLoading(false);
          return;
        }
      }

      setUser(u ?? null);
      if (u?.uid) {
        updateUserStreak(u.uid).catch(() => {});
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

 const logout = async () => {
  await signOut(auth);
};

const value = useMemo(() => ({ user, loading, logout }), [user, loading]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}