import './FeaturesSection.css';

export default function FeaturesSection() {
  return (
    <section className="section features-section" id="features">
      <div className="container">
        
        {/* Section Header */}
        <div className="features-header text-center">
          <span className="features-badge">All-in-One Platform</span>
          <h2>Everything you need to run exams flawlessly.</h2>
          <p>No more juggling multiple software. JustCBT handles the entire exam lifecycle from creation to results.</p>
        </div>

        {/* Bento Box Grid */}
        <div className="bento-grid">
          
          {/* Large Feature 1 */}
          <div className="bento-card large-card">
            <div className="bento-icon">🤖</div>
            <h3>AI Auto-Grading</h3>
            <p>Instantly grade theory, math, and MCQs. Save thousands of hours with our AI engine.</p>
            <div className="bento-visual">
              {/* Placeholder for a mini UI representation */}
              <div className="fake-ui-bar">
                <div className="fake-ui-fill" style={{ width: '85%' }}></div>
              </div>
              <span>Grading in progress... 85%</span>
            </div>
          </div>

          {/* Small Feature 2 */}
          <div className="bento-card">
            <div className="bento-icon">🛡️</div>
            <h3>Anti-Cheat Mode</h3>
            <p>Block tab switching, copy-pasting, and dev tools automatically.</p>
          </div>

          {/* Small Feature 3 */}
          <div className="bento-card">
            <div className="bento-icon">📐</div>
            <h3>LaTeX Support</h3>
            <p>Complex math equations render beautifully and professionally.</p>
          </div>

          {/* Medium Feature 4 */}
          <div className="bento-card wide-card">
            <div className="bento-icon">📚</div>
            <h3>Lesson Notes & Plans</h3>
            <p>Generate curriculum-aligned lesson notes and weekly plans in one click.</p>
          </div>

          {/* Small Feature 5 */}
          <div className="bento-card">
            <div className="bento-icon">📊</div>
            <h3>Custom Grading</h3>
            <p>Choose from WAEC, British, American, or custom CA weightings.</p>
          </div>
          
          {/* Small Feature 6 */}
          <div className="bento-card">
            <div className="bento-icon">📄</div>
            <h3>Report Cards</h3>
            <p>Generate professional, downloadable report cards instantly.</p>
          </div>

        </div>
      </div>
    </section>
  );
}