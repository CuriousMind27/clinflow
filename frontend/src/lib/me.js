import { createContext, useContext, useState, createElement } from "react";

const KEY = "clinflow_demo_session";
export const ROLE_LABELS = { receptionist: "Reception desk", nurse: "Nurse", doctor: "Doctor" };

export const getSession = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s && ROLE_LABELS[s.role] ? s : null;
  } catch {
    return null;
  }
};

const MeContext = createContext(null);

// Demo sign-in: the person picks a role and name. Nothing is verified.
export function MeProvider({ children }) {
  const [session, setSession] = useState(getSession());
  const signIn = (role, name) => {
    const s = { role, name: name.trim() || ROLE_LABELS[role] };
    localStorage.setItem(KEY, JSON.stringify(s));
    setSession(s);
  };
  const signOut = () => { localStorage.removeItem(KEY); setSession(null); };
  const me = session ? { ...session, email: "", user_id: `demo-${session.role}` } : null;
  return createElement(MeContext.Provider, { value: { me, error: null, signIn, signOut } }, children);
}

export const useMe = () => useContext(MeContext);

export const ROLE_HOME = {
  nurse: "/app/nurse",
  doctor: "/app/doctor",
  receptionist: "/app/reception",
};
