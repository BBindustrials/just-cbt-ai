export default function TestimonialsSection() {
    return (
      <section className="section testimonials-section">
        <div className="container">
          <div className="section-header text-center">
            <h2>What School Leaders Say</h2>
          </div>
          <div className="testimonials-grid">
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"JustCBT saved our school over ₦200,000 in printing costs for one term alone, and completely stopped cheating in our SSS3 exams."</p>
              <cite>— Mr. Adebayo, Principal, Lagos</cite>
            </div>
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"My teachers now generate their lesson plans and exams in minutes. The custom CA grading system matches our school rules perfectly."</p>
              <cite>— Mrs. Okonkwo, Academic Director, Abuja</cite>
            </div>
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"The admin workload insights are a game-changer. I can finally see exactly what each teacher is doing in real-time."</p>
              <cite>— Dr. Bello, Proprietor, Ibadan</cite>
            </div>
          </div>
        </div>
      </section>
    );
  }