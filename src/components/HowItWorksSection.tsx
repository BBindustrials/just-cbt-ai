import './HowItWorksSection.css';

export default function HowItWorksSection() {
  const videoId = "mkoMOc6Qxy0"; 

  return (
    <section className="section how-it-works-section" id="how-it-works">
      
      {/* DECORATIVE BACKGROUND SVGs (Dark Section) */}
      <div className="section-bg-decorations">
        <div className="section-deco-square section-deco-square-1"></div>
        <div className="section-deco-square section-deco-square-2"></div>
        
        {/* NEW: Added for Desktop/Mobile */}
        <div className="section-deco-square section-deco-square-3"></div>
        <div className="section-deco-ring section-deco-ring-1"></div>
        <svg className="section-deco-dots" width="300" height="300" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="secDots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="2" fill="var(--blue-800)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#secDots)" />
        </svg>
      </div>

      <div className="container">
        
        <div className="video-showcase-wrapper">
          
          {/* TEXT ON DARK BACKGROUND */}
          <div className="video-header text-center">
            <h2>JustCBT in Action.</h2>
            <p>It's Easier Than You Think — Watch This</p>
          </div>

          {/* LIGHT BLUE CONTAINER */}
          <div className="video-showcase-container">
            
            {/* DECORATIONS INSIDE LIGHT BLUE CONTAINER */}
            <div className="video-decorations">
              
              {/* Top Left Dots */}
              <svg className="vid-deco-dots vid-deco-dots-1" width="200" height="200" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="vidDots1" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="2" fill="var(--blue-900)" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#vidDots1)" />
              </svg>

              {/* NEW: Bottom Right Dots */}
              <svg className="vid-deco-dots vid-deco-dots-2" width="150" height="150" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="vidDots2" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="2" fill="var(--blue-900)" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#vidDots2)" />
              </svg>

              <div className="vid-deco-ring"></div>
              
              {/* NEW: Large hollow circle for mobile */}
              <div className="vid-deco-ring-large"></div>

              <div className="vid-deco-square vid-deco-square-1"></div>
              <div className="vid-deco-square vid-deco-square-2"></div>
              
              {/* NEW: Extra squares */}
              <div className="vid-deco-square vid-deco-square-3"></div>
              <div className="vid-deco-square vid-deco-square-4"></div>
            </div>

            <div className="video-center-box">
              <div className="video-wrapper">
                <iframe 
                  width="100%" 
                  height="100%" 
                  src={`https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&controls=0&modestbranding=1&rel=0`}
                  title="JustCBT How It Works"
                  frameBorder="0" 
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                  allowFullScreen
                  className="youtube-iframe"
                ></iframe>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* CONVEX BOTTOM WAVE */}
      <div className="how-bottom-svg">
        <svg 
          viewBox="0 0 1440 120" 
          fill="none" 
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
        >
          <path 
            d="M0 0C400 120 1040 120 1440 0V120H0V0Z" 
            fill="#ffffff" 
          />
        </svg>
      </div>

    </section>
  );
}