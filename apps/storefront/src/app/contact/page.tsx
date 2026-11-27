import { Clock, Mail, MapPin } from 'lucide-react';
import { ContactForm } from './ContactForm';

/**
 * The support inbox this page writes to. It is the address displayed in the
 * contact information beside the form, so the two can never disagree.
 */
const SUPPORT_EMAIL = 'support@nest-electronics.com';

export default function ContactPage() {
  const contactInfo = [
    { icon: Mail, label: 'Email', value: SUPPORT_EMAIL },
    { icon: MapPin, label: 'Location', value: 'Cairo, Egypt' },
    { icon: Clock, label: 'Hours', value: 'Sat–Thu, 9am – 6pm' },
  ];

  return (
    <div className="container-nest py-12 grid grid-cols-1 lg:grid-cols-2 gap-12">
      {/* Left Info */}
      <div>
        <h1 className="text-2xl font-heading font-semibold text-foreground mb-2">Get in Touch</h1>
        <p className="text-base text-foreground-muted mb-8">
          Our team of engineers is ready to help you with your project.
        </p>
        <div className="space-y-4">
          {contactInfo.map((item, i) => (
            <div key={i} className="flex items-start gap-3">
              <item.icon className="text-primary text-lg mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="text-xs text-foreground-muted uppercase tracking-wide">{item.label}</p>
                <p className="text-sm text-foreground font-medium">{item.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Form */}
      <ContactForm supportEmail={SUPPORT_EMAIL} />
    </div>
  );
}
