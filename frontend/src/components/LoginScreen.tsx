"use client";

import { FormEvent, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { EllieMark } from '@/design-system/EllieMark';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { TOKENS } from '@/design-system/tokens';
import { loginErrorMessage } from '@/lib/session';
import { useSession } from '@/state/session';

export function LoginScreen() {
  const { login } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSending) return;
    setIsSending(true);
    setError(null);
    try {
      await login(username.trim(), password);
    } catch (cause) {
      setError(loginErrorMessage(cause));
      setPassword('');
      setIsSending(false);
    }
  };

  return (
    <main className={TOKENS.login.screen}>
      <div className={TOKENS.login.panel}>
        <div className={TOKENS.login.brand}>
          <EllieMark className={TOKENS.login.mark} />
          <div>
            <h1 className={TOKENS.typography.title}>Ellie</h1>
            <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Memória de elefante para o seu caixa.</p>
          </div>
        </div>
        <Card>
          <form onSubmit={submit} className={TOKENS.login.form} noValidate>
            <Field label="Usuário">
              <Input
                name="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
              />
            </Field>
            <Field label="Senha">
              <Input
                name="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>
            {error && (
              <p role="alert" className={TOKENS.login.error}>
                {error}
              </p>
            )}
            <Button type="submit" size="lg" fullWidth disabled={isSending || !username.trim() || !password}>
              {isSending ? 'Entrando...' : 'Entrar'}
            </Button>
            <p className={TOKENS.login.hint}>Esqueceu a senha? Peça uma nova a quem criou o seu acesso.</p>
          </form>
        </Card>
      </div>
    </main>
  );
}
