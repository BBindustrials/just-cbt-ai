export default function ImpactSection() {
    return (
      <section className="section impact-section">
        <div className="container split-layout reverse">
          <div className="split-image">
            <div className="blob-shape">
              <img src="/images/teacher-control.png" alt="Teacher control panel" className="blob-image" />
            </div>
          </div>
          <div className="split-content">
            <div className="section-header">
              <h2>Why It Matters</h2>
            </div>
            <div className="impact-grid">
              <div className="impact-card">
                <h3>👩‍🏫 For School Admins</h3>
                <ul>
                  <li>✔ Drastically reduce examination printing costs</li>
                  <li>✔ Track teacher workloads and performance</li>
                  <li>✔ Strengthen examination security and reduce cheating</li>
                </ul>
              </div>
              <div className="impact-card">
                <h3>📚 For Teachers</h3>
                <ul>
                  <li>✔ Generate questions and lesson notes instantly</li>
                  <li>✔ Reduce manual marking by up to 90%</li>
                  <li>✔ Use custom rubrics, CA weightings, and full mark overrides</li>
                </ul>
              </div>
              <div className="impact-card">
                <h3>🎓 For Students & Parents</h3>
                <ul>
                  <li>✔ Take fair, randomized assessments</li>
                  <li>✔ Receive instant feedback on theory answers</li>
                  <li>✔ Track academic progress through the parent portal</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }