import { useEffect, useRef, useState } from 'react';
import './WhoIsItFor.css';

export default function WhoIsItFor() {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          // Once it has animated, we don't need to observe anymore
          observer.disconnect();
        }
      },
      { 
        // Triggers when 30% of the section is visible
        threshold: 0.3,
        // Pushes the trigger point 100px inside the viewport
        rootMargin: '-100px 0px' 
      } 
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
    <section className="section who-is-it-for" id="who-is-it-for" ref={sectionRef}>
      
      {/* SVG DECORATIONS */}
      <div className="who-decorations">
        <div className="who-deco-ring who-deco-ring-1"></div>
        <div className="who-deco-ring who-deco-ring-2"></div>
        <div className="who-deco-ring who-deco-ring-3"></div>

        <div className="who-deco-square who-deco-square-1"></div>
        <div className="who-deco-square who-deco-square-2"></div>
        <div className="who-deco-square who-deco-square-3"></div>
        <div className="who-deco-square who-deco-square-4"></div>
        <div className="who-deco-square who-deco-square-5"></div>
        
        <div className="who-deco-rect who-deco-rect-1"></div>
        <div className="who-deco-rect who-deco-rect-2"></div>
      </div>

      <div className="container relative-z">
        
        {/* HEADER - Starts AFTER 0.3s so you clearly see it */}
        <div className={`who-header-block ${isVisible ? 'animate-header-in' : ''}`}>
          <div className="who-header-wrapper">
            <div className="who-header-deco who-header-deco-left">
              <div className="header-line"></div>
              <div className="header-square"></div>
            </div>
            
            <h2 className="who-main-title">Built for Everyone in Your School</h2>
            
            <div className="who-header-deco who-header-deco-right">
              <div className="header-square"></div>
              <div className="header-line"></div>
            </div>
          </div>
          
          <p className="who-subtitle">
            Whether you are running the school, teaching the class, or taking the exam, JustCBT makes the experience seamless.
          </p>
        </div>

        {/* V-SHAPED ORBS CONTAINER */}
        <div className="orbs-container">
          
          {/* ORB 1: SCHOOLS */}
          <div 
            className={`orb-wrapper orb-schools ${isVisible ? 'animate-orb-in' : ''}`}
            style={{ transitionDelay: '0.8s' }} // Starts AFTER the header
          >
            <div className="orb-image-container">
              <img 
                src="/images/school.jpg" 
                alt="School Administrators" 
                className="orb-img"
                onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/400x400/172554/ffffff?text=School'; }}
              />
              <div className="orb-overlay"></div>
            </div>
            <div className="orb-content">
              <h3>For School Admins</h3>
              <ul>
                <li>✔ Cut printing costs by 90%</li>
                <li>✔ Monitor teacher workloads</li>
                <li>✔ End exam malpractice</li>
              </ul>
            </div>
          </div>

          {/* ORB 2: TEACHERS */}
          <div 
            className={`orb-wrapper orb-teachers ${isVisible ? 'animate-orb-in' : ''}`}
            style={{ transitionDelay: '1.0s' }} // Starts after School orb
          >
            <div className="orb-image-container">
              <img 
                src="/images/teacher.jpg" 
                alt="Teachers" 
                className="orb-img"
                onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/400x400/1e3a8a/ffffff?text=Teacher'; }}
              />
              <div className="orb-overlay"></div>
            </div>
            <div className="orb-content">
              <h3>For Teachers</h3>
              <ul>
                <li>✔ Generate questions in seconds</li>
                <li>✔ AI marks theory instantly</li>
                <li>✔ Reclaim your weekends</li>
              </ul>
            </div>
          </div>

          {/* ORB 3: STUDENTS */}
          <div 
            className={`orb-wrapper orb-students ${isVisible ? 'animate-orb-in' : ''}`}
            style={{ transitionDelay: '1.2s' }} // Starts after Teacher orb
          >
            <div className="orb-image-container">
              <img 
                src="/images/student.jpg" 
                alt="Students" 
                className="orb-img"
                onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/400x400/1e40af/ffffff?text=Student'; }}
              />
              <div className="orb-overlay"></div>
            </div>
            <div className="orb-content">
              <h3>For Students</h3>
              <ul>
                <li>✔ Take secure, fair exams</li>
                <li>✔ Get instant AI feedback</li>
                <li>✔ Track academic progress</li>
              </ul>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}