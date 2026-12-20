'use client';

import { FormEvent, useState } from 'react';
import { Btn, Card, FormGroup, Input } from '@/components/shared/ui';
import { supabase } from '@/lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErro('');
    setEntrando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    // Em caso de sucesso, o AuthGate percebe a sessão e troca de tela.
    if (error) {
      setErro(error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Tente novamente.');
      setEntrando(false);
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg)] p-4">
      <Card className="w-full max-w-[360px]">
        <h1 className="text-lg font-semibold text-[var(--text)]">
          Lune <span className="text-[var(--brand)]">Perfumes</span>
        </h1>
        <p className="mb-4 text-xs text-[var(--text-hint)]">Estoque &amp; Vendas</p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <FormGroup label="E-mail">
            <Input type="email" name="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormGroup>
          <FormGroup label="Senha">
            <Input type="password" name="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </FormGroup>
          {erro && (
            <p role="alert" className="text-xs text-[var(--red)]">
              {erro}
            </p>
          )}
          <Btn type="submit" variant="primary" full disabled={entrando}>
            {entrando ? 'Entrando...' : 'Entrar'}
          </Btn>
        </form>
      </Card>
    </main>
  );
}
