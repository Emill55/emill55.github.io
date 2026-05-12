import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "../api/client";

export type User = {
  id: string;
  email: string;
  name: string;
  phone: string;
  school: string;
  grade: string;
  venmo: string;
  profile_image: string;
  student_id_image: string;
  verified: boolean;
  emergency_contacts: { name: string; phone: string; relationship: string }[];
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (u: User | null) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem("rs_token");
        if (token) {
          const { data } = await api.get("/auth/me");
          setUser(data);
        }
      } catch (e) {
        await AsyncStorage.removeItem("rs_token");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const { data } = await api.post("/auth/login", { email, password });
    await AsyncStorage.setItem("rs_token", data.token);
    setUser(data.user);
  };

  const register = async (payload: any) => {
    const { data } = await api.post("/auth/register", payload);
    await AsyncStorage.setItem("rs_token", data.token);
    setUser(data.user);
  };

  const logout = async () => {
    await AsyncStorage.removeItem("rs_token");
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
    } catch {}
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
