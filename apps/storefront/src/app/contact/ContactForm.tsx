'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';

/**
 * The contact form island — the only interactive part of `/contact`.
 *
 * The page itself is a server component; this island owns the draft, the
 * validation and the mailto hand-off. Errors are wired for assistive tech:
 * every input has an `id` its label points at (`htmlFor`), an error gets
 * its own `id` that the input names via `aria-describedby`, and
 * `aria-invalid` marks the field — a screen reader announces the error
 * with the field instead of leaving it as a coloured paragraph below it.
 *
 * The hand-off itself is unchanged and honest (see the F17 note below):
 * there is still no contact-messages backend, so the message goes to the
 * visitor's own email client, addressed to the support inbox, and nothing
 * is claimed sent until they send it there.
 */
export function ContactForm({ supportEmail }: { supportEmail: string }) {
  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [opened, setOpened] = useState(false);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name || formData.name.length < 2) newErrors.name = 'Name is required';
    if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email address';
    if (!formData.subject || formData.subject.length < 3) newErrors.subject = 'Subject is required';
    if (!formData.message || formData.message.length < 20) newErrors.message = 'Message must be at least 20 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /*
   * F17 — this form used to fake delivery: it waited a second, showed
   * "sent successfully", and discarded the message. There is still no
   * contact-messages backend (and the owner's chosen channel is WhatsApp,
   * D16, whose number is not yet supplied), so the honest behaviour is to
   * hand the message to the visitor's OWN email client, addressed to the
   * support inbox, with everything they typed prefilled — and to say
   * exactly that. Nothing is claimed sent until they send it there.
   */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const body = `${formData.message}\n\n— ${formData.name} (${formData.email})`;
    const href = `mailto:${supportEmail}?subject=${encodeURIComponent(formData.subject)}&body=${encodeURIComponent(body)}`;

    window.location.href = href;
    setOpened(true);
  };

  const field = (key: 'name' | 'email' | 'subject' | 'message') => ({
    id: `contact-${key}`,
    errorId: `contact-${key}-error`,
    invalid: errors[key] !== undefined,
  });

  return (
    <div className="bg-white border border-border rounded-lg p-6 shadow-card">
      <h2 className="text-lg font-heading font-semibold text-foreground mb-4">Send us a Message</h2>
      <p className="text-sm text-foreground-muted mb-4">
        This opens your own email app with the message addressed to us — nothing is sent until
        you press send there. You can also write to us directly at {supportEmail}.
      </p>
      {opened && (
        <div role="status" className="p-4 mb-4 bg-success-light border border-success/20 rounded-md text-success text-sm">
          Your email app should have opened with your message ready to send. If it did not, email
          us at {supportEmail} instead.
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor={field('name').id} className="block text-xs font-medium text-foreground-muted mb-1">Name</label>
          <input
            id={field('name').id}
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            aria-invalid={field('name').invalid}
            aria-describedby={field('name').invalid ? field('name').errorId : undefined}
            className="input-base"
            placeholder="Your name"
          />
          {errors.name && <p id={field('name').errorId} className="text-xs text-danger mt-1">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor={field('email').id} className="block text-xs font-medium text-foreground-muted mb-1">Email</label>
          <input
            id={field('email').id}
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            aria-invalid={field('email').invalid}
            aria-describedby={field('email').invalid ? field('email').errorId : undefined}
            className="input-base"
            placeholder="you@example.com"
          />
          {errors.email && <p id={field('email').errorId} className="text-xs text-danger mt-1">{errors.email}</p>}
        </div>
        <div>
          <label htmlFor={field('subject').id} className="block text-xs font-medium text-foreground-muted mb-1">Subject</label>
          <input
            id={field('subject').id}
            type="text"
            value={formData.subject}
            onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
            aria-invalid={field('subject').invalid}
            aria-describedby={field('subject').invalid ? field('subject').errorId : undefined}
            className="input-base"
            placeholder="How can we help?"
          />
          {errors.subject && <p id={field('subject').errorId} className="text-xs text-danger mt-1">{errors.subject}</p>}
        </div>
        <div>
          <label htmlFor={field('message').id} className="block text-xs font-medium text-foreground-muted mb-1">Message</label>
          <textarea
            id={field('message').id}
            rows={5}
            value={formData.message}
            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
            aria-invalid={field('message').invalid}
            aria-describedby={field('message').invalid ? field('message').errorId : undefined}
            className="input-base resize-none"
            placeholder="Tell us more about your inquiry..."
          />
          {errors.message && <p id={field('message').errorId} className="text-xs text-danger mt-1">{errors.message}</p>}
        </div>
        <button
          type="submit"
          className="btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          Open in your email app
        </button>
      </form>
    </div>
  );
}
