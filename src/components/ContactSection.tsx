import { useEffect, useRef, useState } from 'react';
import './ContactSection.css';

interface ContactProps {
  formStatus: string | null;
  formLoading: boolean;
  handleContactSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export default function ContactSection({ formStatus, formLoading, handleContactSubmit }: ContactProps) {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.1 } 
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => {
      if (sectionRef.current) {
        observer.unobserve(sectionRef.current);
      }
    };
  }, []);

  return (
    <section className="section contact-section" id="contact" ref={sectionRef}>
      
      {/* RICH SVG DECORATIONS */}
      <div className="contact-decorations">
        <div className="contact-deco-ring contact-ring-1"></div>
        <div className="contact-deco-ring contact-ring-2"></div>
        <div className="contact-deco-ring contact-ring-3"></div>
        
        <div className="contact-deco-square contact-square-1"></div>
        <div className="contact-deco-square contact-square-2"></div>
        <div className="contact-deco-square contact-square-3"></div>

        <div className="contact-deco-triangle contact-triangle-1"></div>
        <div className="contact-deco-triangle contact-triangle-2"></div>
      </div>

      <div className="container contact-container relative-z">
        
        {/* LEFT SIDE - Animates from Left */}
        <div className={`contact-info-side ${isVisible ? 'animate-contact-left' : ''}`}>
          <div className="contact-badge">Get in Touch</div>
          <h2>Let's Talk About<br/>Your School.</h2>
          <p className="contact-subtitle">
            Whether you want a custom quote, a live demo for your staff, or just have a question, we're here to help.
          </p>

          <div className="direct-contact-cards">
            {/* WhatsApp Card */}
            <a href="https://wa.me/2348130458020" target="_blank" rel="noopener noreferrer" className="direct-card">
              <div className="direct-icon whatsapp-icon">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                </svg>
              </div>
              <div className="direct-text">
                <span>WhatsApp Us</span>
                <strong>+234 813 045 8020</strong>
              </div>
            </a>

            {/* Phone Card */}
            <a href="tel:+2348130458020" className="direct-card">
              <div className="direct-icon phone-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                </svg>
              </div>
              <div className="direct-text">
                <span>Call Us Directly</span>
                <strong>+234 813 045 8020</strong>
              </div>
            </a>
          </div>

          <div className="contact-note">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
            <span>We typically respond within 2 hours.</span>
          </div>
        </div>

        {/* RIGHT SIDE - Animates from Right */}
        <div className={`contact-form-side ${isVisible ? 'animate-contact-right' : ''}`}>
          <div className="form-card">
            <h3>Request a Demo</h3>
            <p>Fill out the form below and our team will reach out to schedule a walkthrough.</p>

            {formStatus === 'success' && (
              <div className="form-alert success">
                ✅ Message sent successfully! We will get back to you shortly.
              </div>
            )}
            {formStatus === 'error' && (
              <div className="form-alert error">
                ❌ Failed to send. Please try again or call us directly.
              </div>
            )}

            <form onSubmit={handleContactSubmit}>
              <input type="hidden" name="_subject" value="New Inquiry from JustCBT Landing Page" />
              
              <div className="form-row">
                <div className="form-group">
                  <label>Full Name</label>
                  <input type="text" name="name" placeholder="John Doe" required />
                </div>
                <div className="form-group">
                  <label>Email Address</label>
                  <input type="email" name="email" placeholder="john@school.com" required />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>School Name</label>
                  <input type="text" name="institution" placeholder="Bright Future Academy" required />
                </div>
                <div className="form-group">
                  <label>Your Role</label>
                  <select name="role" required>
                    <option value="">Select Role</option>
                    <option>School Owner / Proprietor</option>
                    <option>Principal</option>
                    <option>ICT Coordinator</option>
                    <option>Teacher</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Message</label>
                <textarea name="message" placeholder="Tell us a bit about your school's needs..." rows={4} required></textarea>
              </div>

              <button type="submit" className="form-submit-btn" disabled={formLoading}>
                {formLoading ? 'Sending...' : 'Send Request'}
              </button>
            </form>
          </div>
        </div>

      </div>
    </section>
  );
}