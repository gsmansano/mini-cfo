import { describe, expect, it } from 'vitest';
import { hashPassword, UNKNOWN_USER_HASH, verifyPassword } from './password';

describe('password hashing', () => {
  it('verifies the right password and refuses a wrong one', async () => {
    const stored = await hashPassword('segredo-123', 1000);
    expect(stored).toMatch(/^pbkdf2_sha256\$1000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    await expect(verifyPassword('segredo-123', stored)).resolves.toBe(true);
    await expect(verifyPassword('segredo-124', stored)).resolves.toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same', 1000)).not.toBe(await hashPassword('same', 1000));
  });

  it('refuses malformed hashes and the placeholder for unknown users', async () => {
    await expect(verifyPassword('x', 'plain-text')).resolves.toBe(false);
    await expect(verifyPassword('x', 'pbkdf2_sha256$0$AA==$AA==')).resolves.toBe(false);
    await expect(verifyPassword('x', 'md5$1000$AA==$AA==')).resolves.toBe(false);
    await expect(verifyPassword('', UNKNOWN_USER_HASH)).resolves.toBe(false);
  });

  it('reads hashes written by the Python script', async () => {
    const python = 'pbkdf2_sha256$1000$c2FsdHNhbHRzYWx0c2FsdA==$UJ1LweCczouufSIrhC8O5S1MwILPFSGd/A758JsO04A=';
    await expect(verifyPassword('dono-local', python)).resolves.toBe(true);
    await expect(verifyPassword('dono-locaI', python)).resolves.toBe(false);
  });
});
