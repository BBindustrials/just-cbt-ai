import { useEffect, useRef, useState } from 'react';
import './FinalCTA.css';

interface FinalCTAProps {
  handleGetStarted: () => void;
}

export default function FinalCTA({ handleGetStarted }: FinalCTAProps) {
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
    <section className="final-cta-section" ref={sectionRef}>
      
      {/* BACKGROUND DECORATIONS */}
      <div className="cta-bg-decorations">
        <div className="cta-glow cta-glow-1"></div>
        <div className="cta-glow cta-glow-2"></div>
        <div className="cta-square cta-square-1"></div>
        <div className="cta-square cta-square-2"></div>
        <div className="cta-square cta-square-3"></div>
        <div className="cta-ring cta-ring-1"></div>
        <div className="cta-ring cta-ring-2"></div>
      </div>

      <div className="container relative-z">
        <div className="cta-content">
          
          {/* Animates First (1.5s) */}
          <div className={`cta-header-block ${isVisible ? 'animate-cta-header' : ''}`}>
            <h2>Move Your School<br/>Into the Future Today.</h2>
            <p>
              Join the forward-thinking schools saving thousands of hours and delivering 
              better learning outcomes with JustCBT AI.
            </p>
          </div>
          
          {/* Animates Second (2.0s) */}
          <div className={`cta-buttons-block ${isVisible ? 'animate-cta-buttons' : ''}`}>
            <div className="cta-buttons">
              <button onClick={handleGetStarted} className="cta-btn-primary">
                START 30 DAYS FREE TRIAL NOW
              </button>
              <button onClick={handleGetStarted} className="cta-btn-secondary">
                Request a Demo
              </button>
            </div>
            
            <span className="cta-note">
              No credit card required. Setup takes less than 24 hours.
            </span>
          </div>

        </div>
      </div>
    </section>
  );
}