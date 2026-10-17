import { useEffect, useRef, useState } from 'react';
import './PilotSection.css';

export default function PilotSection() {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.1 } // Trigger when 10% of the section is visible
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
    <section className="section pilot-section" id="pilot" ref={sectionRef}>
      
      {/* TOP CONVEX WAVE */}
      <div className="pilot-top-svg">
        <svg viewBox="0 0 1440 120" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
          <path d="M0 0C400 120 1040 120 1440 0V0H0Z" fill="#ffffff" />
        </svg>
      </div>

      {/* BACKGROUND DECORATIONS */}
      <div className="pilot-bg-decorations">
        <div className="pilot-glow pilot-glow-1"></div>
        <div className="pilot-glow pilot-glow-2"></div>
        <div className="pilot-ring pilot-ring-1"></div>
        <div className="pilot-ring pilot-ring-2"></div>
        <div className="pilot-square pilot-square-1"></div>
        <div className="pilot-square pilot-square-2"></div>
        <div className="pilot-square pilot-square-3"></div>
        
        <svg className="pilot-dots" width="300" height="300" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="pilotDots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="2.5" fill="var(--blue-800)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#pilotDots)" />
        </svg>
      </div>

      <div className="container relative-z">
        <div className="pilot-content-wrapper">
          
          {/* LEFT SIDE: TEXT (Animates from Left) */}
          <div className={`pilot-text-content ${isVisible ? 'animate-pilot-left' : ''}`}>
            <div className="pilot-badge">
              <span className="pulse-dot"></span>
              Limited Availability
            </div>
            
            <h2>Be One of Our First<br/>10 Pilot Schools</h2>
            
            <p className="pilot-subtitle">
              We are looking for forward-thinking schools to shape the future of examinations with us. 
              Get exclusive perks, free onboarding, and a heavily discounted rate in exchange for your feedback.
            </p>

            <ul className="pilot-benefits">
              <li>
                <div className="check-icon">✓</div>
                <div>
                  <strong>Free Onboarding & Training</strong>
                  <span>We set up your teachers and ICT admins personally.</span>
                </div>
              </li>
              <li>
                <div className="check-icon">✓</div>
                <div>
                  <strong>Direct Founder Access</strong>
                  <span>Your feedback goes straight into our development roadmap.</span>
                </div>
              </li>
              <li>
                <div className="check-icon">✓</div>
                <div>
                  <strong>Exclusive Pilot Pricing</strong>
                  <span>Lock in a heavily discounted rate for your first full term.</span>
                </div>
              </li>
            </ul>

            <div className="pilot-cta-wrapper">
              <button className="pilot-cta-btn">
                Apply for Pilot Access
              </button>
              <span className="pilot-urgency">Only 6 spots remaining</span>
            </div>
          </div>

          {/* RIGHT SIDE: VISUAL CARD (Animates from Right) */}
          <div className={`pilot-visual ${isVisible ? 'animate-pilot-right' : ''}`}>
            <div className="pilot-card-glow"></div>
            <div className="pilot-card">
              <div className="pilot-card-header">
                <div className="pilot-card-icon">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                  </svg>
                </div>
                <h3>Pilot Program 2026</h3>
              </div>
              
              <div className="pilot-card-body">
                <div className="pilot-stat">
                  <span className="stat-number">10</span>
                  <span className="stat-label">Total Spots</span>
                </div>
                <div className="pilot-divider"></div>
                <div className="pilot-stat">
                  <span className="stat-number">4</span>
                  <span className="stat-label">Already Filled</span>
                </div>
                <div className="pilot-divider"></div>
                <div className="pilot-stat">
                  <span className="stat-number highlight">6</span>
                  <span className="stat-label">Spots Left</span>
                </div>
              </div>

              <div className="pilot-progress-bar">
                <div className="pilot-progress-fill" style={{ width: '40%' }}></div>
              </div>
              <p className="pilot-card-footer">Join 4 other forward-thinking schools.</p>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}