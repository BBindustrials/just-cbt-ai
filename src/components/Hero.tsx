// src/components/Hero.tsx
import { useEffect, useRef, useState } from 'react';
import './Hero.css';

interface HeroProps {
  displayText: string;
  handleGetStarted: () => void;
}

export default function Hero({ displayText, handleGetStarted }: HeroProps) {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          // Optional: disconnect after triggering once
          // observer.disconnect(); 
        }
      },
      { threshold: 0.1 } // Triggers when 10% of the section is visible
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
    <section className="section hero-section" id="hero" ref={sectionRef}>
      <div className="hero-bg-svg">
        <svg 
          className="wave wave-white" 
          viewBox="0 0 1440 900" 
          fill="none" 
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
        >
          <path 
            d="M0 900V450C300 200 700 800 1100 500C1250 380 1350 450 1440 350V900H0Z" 
            fill="#ffffff" 
          />
        </svg>
      </div>

      <div className="container split-layout hero-layout">
        {/* CONTENT - Slides in from Left */}
        <div className={`split-content hero-content ${isVisible ? 'animate-slide-left' : ''}`}>
          <div className="badge">🏫 Built for Secondary Schools & Colleges</div>
          <h1 className="hero-title">
            <span className="typed-text">{displayText}</span>
            <span className="cursor">|</span>
          </h1>
          <p className="hero-subheadline">
            JustCBT is the AI-powered exam platform built for Nigerian schools. 
            Create MCQ and theory questions from your topics or lesson notes, 
            conduct secure online exams, and mark hundreds of scripts in minutes.
          </p>
        </div>
        
        {/* IMAGES - Slides in from Right */}
        <div className={`split-image hero-mockup-container ${isVisible ? 'animate-slide-right' : ''}`}>
          <div className="mockup-wrapper">
            <div className="laptop-mockup">
              <div className="laptop-screen">
                <img 
                  src="/images/dashboard-screenshot.png" 
                  alt="JustCBT Dashboard" 
                  className="app-screenshot" 
                  onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/800x500/1e3a8a/ffffff?text=Dashboard+Screenshot+Missing'; }} 
                />
              </div>
              <div className="laptop-base"></div>
            </div>
            <div className="phone-mockup">
              <div className="phone-screen">
                <img 
                  src="/images/mobile-screenshot.jpeg" 
                  alt="JustCBT Mobile App" 
                  className="app-screenshot" 
                  onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/300x600/1e40af/ffffff?text=App+Screenshot+Missing'; }} 
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="hero-cta-bottom-wrapper">
        <button onClick={handleGetStarted} className="btn-primary hero-btn-dynamic">
          START 30 DAYS FREE TRIAL NOW
        </button>
      </div>
    </section>
  );
}