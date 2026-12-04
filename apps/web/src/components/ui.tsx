import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { RequestError } from '../lib/api.ts';
import { useI18n } from '../lib/i18n.tsx';

const base = 'inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2 text-center font-semibold transition-colors disabled:opacity-50';
export const buttonClass = {
  primary: `${base} bg-primary text-white hover:bg-primary-hover`,
  secondary: `${base} bg-raised text-ink hover:bg-line`,
  danger: `${base} border border-bad text-bad hover:bg-raised`,
};
export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonClass }) {
  return <button type="button" className={`${buttonClass[variant]} ${className}`} {...props} />;
}

export const inputClass = 'min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-ink aria-[invalid=true]:border-bad disabled:opacity-60';

export function Field({ label, error, hint, ref, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string; ref?: Ref<HTMLInputElement> }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <input id={id} ref={ref} className={inputClass} aria-invalid={!!error} aria-describedby={`${id}-msg`} {...props} />
      <p id={`${id}-msg`} className={`text-sm ${error ? 'text-bad' : 'text-muted'}`}>{error ? `⚠ ${error}` : hint}</p>
    </div>
  );
}

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <section className={`rounded-2xl bg-surface p-4 sm:p-5 ${className}`}>{children}</section>
);

export const Alert = ({ children }: { children: ReactNode }) => (
  <div role="alert" className="rounded-xl border border-bad p-3 text-bad">⚠ {children}</div>
);

export function Loading() {
  const { t } = useI18n();
  return <p role="status" className="p-6 text-muted">{t('loading')}</p>;
}

export function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  const status = error instanceof RequestError ? error.status : -1;
  return (
    <div className="space-y-3">
      <Alert>{t(status === 0 ? 'offlineError' : status === 404 ? 'notFound' : 'genericError')}</Alert>
      <Button variant="secondary" onClick={retry}>{t('retry')}</Button>
    </div>
  );
}

/** Native modal dialog: focus trapping and Escape come from the browser. */
export function Confirm({ open, message, onConfirm, onClose }: { open: boolean; message: string; onConfirm: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={message} className="m-auto w-[min(92vw,24rem)] rounded-2xl bg-raised p-5 text-ink backdrop:bg-black/70">
      <p className="mb-4">{message}</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
        <Button onClick={onConfirm}>{t('confirm')}</Button>
      </div>
    </dialog>
  );
}

export function Chips<T extends string | number>({ legend, hint, options, value, onChange, multiple = false }: {
  legend: string; hint?: string; options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; multiple?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 font-semibold">{legend}</legend>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const checked = value.includes(o.value);
          return (
            <label key={o.value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 ${checked ? 'border-accent bg-raised' : 'border-line'}`}>
              <input
                type={multiple ? 'checkbox' : 'radio'} name={name} checked={checked} className="size-4 accent-primary"
                onChange={() => onChange(!multiple ? [o.value] : checked ? value.filter((v) => v !== o.value) : [...value, o.value])}
              />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
