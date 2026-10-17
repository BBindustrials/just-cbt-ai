import { useEffect, useRef, useState } from 'react';
import './SolutionsSection.css';

function useInView(options = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsInView(true);
      }
    }, { threshold: 0.2, ...options });

    if (ref.current) observer.observe(ref.current);
    return () => {
      if (ref.current) observer.unobserve(ref.current);
    };
  }, [options]);

  return { ref, isInView };
}

export default function SolutionsSection() {
  const { ref, isInView } = useInView();

  const solutions = [
    {
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
      ),
      title: "Save Hours Marking",
      desc: "AI grades theory, math, and MCQ instantly. Give teachers their weekends back."
    },
    {
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
          <circle cx="9" cy="7" r="4"/>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
          <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
        </svg>
      ),
      title: "Easy for Teachers & ICT",
      desc: "No complex training required. If you can use WhatsApp, you can use JustCBT."
    },
    {
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10"/>
          <line x1="12" y1="20" x2="12" y2="4"/>
          <line x1="6" y1="20" x2="6" y2="14"/>
        </svg>
      ),
      title: "Total School Monitoring",
      desc: "Track exam progress, student performance, and teacher workloads from one dashboard."
    }
  ];

  return (
    <section className="solutions-section" id="solutions" ref={ref}>
      
      <div className="solutions-bottom-blue"></div>

      <div className="solutions-decorations">
        <svg className="deco-blob" viewBox="0 0 500 500" xmlns="http://www.w3.org/2000/svg">
          <path d="M42.7,-63.3C55.9,-55.5,67.5,-44.4,72.4,-31.1C77.3,-17.8,75.6,-2.4,71.4,11.7C67.1,25.8,60.4,38.7,50.8,49.4C41.2,60.1,28.7,68.6,14.3,74.1C-0.1,79.6,-16.4,82.1,-31.5,78.4C-46.6,74.7,-60.4,64.8,-68.8,51.8C-77.2,38.8,-80.1,22.8,-78.8,7.5C-77.5,-7.8,-71.9,-22.4,-63.5,-34.5C-55.1,-46.6,-43.9,-56.2,-31.3,-64.3C-18.7,-72.4,-4.8,-78.9,9.5,-81.5C23.8,-84.1,47.6,-82.8,42.7,-63.3Z" transform="translate(250 250)" fill="var(--blue-100)" />
        </svg>
        <svg className="deco-dots-main" width="400" height="400" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="solDots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="2.5" fill="var(--blue-900)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#solDots)" />
        </svg>
        <div className="deco-ring deco-ring-1"></div>
        <div className="deco-ring deco-ring-2"></div>
        <div className="deco-square deco-square-1"></div>
        <div className="deco-square deco-square-2"></div>
        <div className="deco-square deco-square-3"></div>
        <div className="deco-square deco-square-4"></div>
      </div>

      <div className="container solutions-container">
        
        <div className={`solutions-content ${isInView ? 'animate-slide-left' : ''}`}>
          
          {/* NEW: Clear, relatable text for Nigerians */}
          <h2>
            Run your school<br/>with zero stress.
          </h2>
          
          <p className="solutions-subtitle">
          Stop spending late nights printing exam papers. Our platform handles the entire process effortlessly, so you can finally focus on what matters: teaching.
          </p>

          <div className="solutions-list">
            {solutions.map((item, idx) => (
              <div key={idx} className="solution-item">
                <div className="solution-icon-wrapper">
                  {item.icon}
                </div>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`solutions-mockup-wrapper ${isInView ? 'animate-slide-right' : ''}`}>
          <div className="giant-phone">
            <div className="giant-phone-notch"></div>
            <div className="giant-phone-screen">
              <img 
                src="/images/mobile-screenshot.jpeg" 
                alt="JustCBT Mobile Interface" 
                className="giant-phone-img"
                onError={(e) => { 
                  (e.target as HTMLImageElement).src = 'https://placehold.co/400x800/172554/ffffff?text=App+Screen'; 
                }}
              />
            </div>
            <div className="giant-phone-btn-vol-up"></div>
            <div className="giant-phone-btn-vol-down"></div>
            <div className="giant-phone-btn-power"></div>
          </div>
        </div>

      </div>

      <div className="solutions-availability-wrapper">
        <div className="devices-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
            <line x1="8" y1="21" x2="16" y2="21"/>
            <line x1="12" y1="17" x2="12" y2="21"/>
          </svg>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
            <line x1="12" y1="18" x2="12.01" y2="18"/>
          </svg>
        </div>
        <span>Available on all Android, iOS and Desktop devices</span>
      </div>

    </section>
  );
}