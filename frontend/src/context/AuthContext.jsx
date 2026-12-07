import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { auth } from "../config/firebase";
import { getMe } from "../api/auth.api";

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async (fallbackUser = null) => {
    const currentUser = fallbackUser || user || auth.currentUser;
    try {
      const data = await getMe();
      if (data) {
        setProfile(data);
        return data;
      }
    } catch (err) {
      console.warn("Backend profile unreachable, using session profile fallback:", err?.message);
    }

    // Graceful fallback so UI is never blocked by a network delay or offline backend
    if (currentUser) {
      const fallback = {
        name: currentUser.displayName || currentUser.email?.split("@")[0] || "User",
        email: currentUser.email,
        _id: currentUser.uid,
      };
      setProfile(fallback);
      return fallback;
    }
    return null;
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await refreshProfile(firebaseUser);
        } catch (err) {
          console.error("Profile refresh error:", err);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signup = (email, password) => createUserWithEmailAndPassword(auth, email, password);
  const login = (email, password) => signInWithEmailAndPassword(auth, email, password);
  const logout = () => signOut(auth);

  const value = { user, profile, loading, signup, login, logout, refreshProfile };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
