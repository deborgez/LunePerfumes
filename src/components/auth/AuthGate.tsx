'use client';

import { ReactNode, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import AppShell from '@/components/layout/AppShell';
import { DataProvider } from '@/context/DataContext';
import { supabase } from '@/lib/supabase';
import LoginScreen from './LoginScreen';

// Só controla o que aparece na tela. Quem protege os dados são as regras (RLS)
// do banco: ver legacy/migration_seguranca_*.sql.
export default function AuthGate({ children }: { children: ReactNode }) {
  // undefined = ainda verificando; null = sem login.
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return <div className="flex min-h-[100dvh] items-center justify-center text-sm text-[var(--text-muted)]">Carregando...</div>;
  }
  if (!session) return <LoginScreen />;

  return (
    <DataProvider key={session.user.id}>
      <AppShell>{children}</AppShell>
    </DataProvider>
  );
}
