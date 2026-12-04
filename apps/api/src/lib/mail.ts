import { mkdir, writeFile } from 'node:fs/promises';

export type Mailer = { send(to: string, subject: string, body: string): Promise<void> };

/** Development: writes each message to a local, git-ignored file. */
export const devMailer: Mailer = {
  async send(to, subject, body) {
    await mkdir('.dev-mail', { recursive: true });
    await writeFile(`.dev-mail/${Date.now()}.txt`, `To: ${to}\nSubject: ${subject}\n\n${body}\n`);
    console.log('[mail:dev] message written to .dev-mail/');
  },
};

/** Production has no provider yet. Never log the body: it can contain reset links. */
export const unconfiguredMailer: Mailer = {
  async send() {
    console.warn('[mail] No production email provider is configured; message dropped.');
  },
};
