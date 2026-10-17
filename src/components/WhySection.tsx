import { useEffect, useRef, useState } from 'react';
import './WhySection.css';

export default function WhySection() {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          // Optional: Disconnect after animating once
          // observer.disconnect();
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

  const painPoints = [
    {
      number: "01",
      title: "Countless Hours Formatting Questions",
      desc: "Stop spending weeks typing, aligning, and formatting exam papers. JustCBT generates properly structured questions from your topics in seconds.",
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
          <polyline points="10 9 9 9 8 9"/>
        </svg>
      )
    },
    {
      number: "02",
      title: "Sleepless Nights Printing Exams",
      desc: "Eliminate the logistical nightmare of printing, sorting, and securing hundreds of exam papers. Deliver exams digitally and save thousands in printing costs.",
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 6 2 18 2 18 9"/>
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
          <rect x="6" y="14" width="12" height="8"/>
        </svg>
      )
    },
    {
      number: "03",
      title: "Countless Hours Marking Theory",
      desc: "AI grades theory, math, and MCQ instantly. What used to take teachers days of manual marking is now completed in minutes with full teacher override control.",
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
      )
    },
    {
      number: "04",
      title: "Malpractice Monitoring",
      desc: "Lock down the exam environment without invasive physical invigilation. Block tab switching, copy-pasting, dev tools and restrict external access automatically.",
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      )
    },
    {
      number: "05",
      title: "Mathematics (LaTeX) Formatting",
      desc: "Formatting complex math equations. JustCBT automatically renders professional LaTeX mathematical equations.",
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10"/>
          <line x1="12" y1="20" x2="12" y2="4"/>
          <line x1="6" y1="20" x2="6" y2="14"/>
        </svg>
      )
    }
  ];

  return (
    <section className="section why-section" id="why" ref={sectionRef}>
      
      {/* TOP SVG WAVE */}
      <div className="why-top-svg">
        <svg viewBox="0 0 1440 150" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
          <path d="M0 0C480 150 960 150 1440 0V0H0Z" fill="#ffffff" />
        </svg>
      </div>
      
      {/* BACKGROUND SHAPES */}
      <div className="why-bg-shapes">
        <svg className="shape shape-dots shape-dots-left" width="400" height="400" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="dotPatternLeft" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="2" fill="var(--blue-200)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dotPatternLeft)" />
        </svg>

        <svg className="shape shape-dots shape-dots-right" width="400" height="400" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="dotPatternRight" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="2" fill="var(--blue-200)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dotPatternRight)" />
        </svg>

        <div className="shape shape-rect shape-rect-1"></div>
        <div className="shape shape-rect shape-rect-2"></div>
        <div className="shape shape-rect shape-rect-3"></div>
        <div className="shape shape-rect shape-rect-4"></div>
        <div className="shape shape-rect shape-rect-5"></div>
        <div className="shape shape-rect shape-rect-6"></div>
      </div>

      <div className="container relative-z">
        {/* Centered Header */}
        <div className="section-header text-center">
          <h2>Why JustCBT AI?</h2>
          <p className="subtitle">
            We make your work easier by eliminating the manual, tedious work so you can focus on education.
          </p>
        </div>

        {/* Pain Point Grid */}
        <div className="pain-points-grid">
          {painPoints.map((point, idx) => (
            <div 
              key={idx} 
              className={`pain-card ${isVisible ? 'animate-card-in' : ''}`}
              // Stagger the animation so cards appear one by one
              style={{ transitionDelay: `${idx * 0.1}s` }}
            >
              <div className="pain-card-number">{point.number}</div>
              <div className="pain-card-content">
                <div className="pain-icon-wrapper">
                  <div className="pain-icon-bg"></div>
                  <div className="pain-icon">
                    {point.icon}
                  </div>
                </div>
                <h3>{point.title}</h3>
                <p>{point.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* BOTTOM SVG WAVE */}
      <div className="why-bottom-svg">
        <svg viewBox="0 0 1440 120" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
          <path d="M0 0C400 120 1040 120 1440 0V120H0V0Z" fill="#ffffff" />
        </svg>
      </div>

    </section>
  );
}