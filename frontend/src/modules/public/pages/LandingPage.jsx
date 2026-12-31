import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AndroidDownload } from '../../../components/ui/AndroidDownload';
import { Header } from '../../../components/layout/Header';
import { Footer } from '../../../components/layout/Footer';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import {
  Sparkles,
  ArrowRight,
  Compass,
  Award,
  ShieldCheck,
  CheckCircle2,
  Layers,
  Flame,
  UserCheck,
  BriefcaseBusiness,
  Users,
  User,
  FileSearch,
  Building2,
  Linkedin,
  Github,
  Instagram,
  GraduationCap
} from 'lucide-react';
import './LandingPage.css';

const TEAM_MENTOR = {
  name: 'Faculty Mentor',
  role: 'Project Mentor · Guidance & Architecture',
  bio: 'Guiding PathfolioApp from an academic concept into a reliable student lifecycle and campus placement platform.',
  image: '/images/team/mentor.svg',
  socials: {
    linkedin: 'https://www.linkedin.com',
    github: 'https://github.com/PathfolioApp',
    instagram: 'https://www.instagram.com'
  }
};

const TEAM_MEMBERS = [
  {
    name: 'Akarshan Gupta',
    role: 'Product & Frontend',
    bio: 'Shapes the student onboarding journey, editorial interface, and portfolio experience.',
    image: 'https://avatars.githubusercontent.com/u/159650602?v=4',
    fallbackImage: '/images/team/akarshan.svg',
    socials: {
      linkedin: 'https://www.linkedin.com/in/akarshan-gupta-455331258/',
      github: 'https://github.com/guptaakarshan',
      instagram: 'https://www.instagram.com'
    }
  },
  {
    name: 'Ashutosh Das',
    role: 'Full-Stack & Android',
    bio: 'Leads backend architecture, Flutter Android app delivery, and release automation.',
    image: 'https://avatars.githubusercontent.com/u/68150772?v=4',
    fallbackImage: '/images/team/ashutosh.svg',
    socials: {
      linkedin: 'https://www.linkedin.com/in/ashutosh-das04/',
      github: 'https://github.com/dashutosh04',
      instagram: 'https://www.instagram.com'
    }
  },
  {
    name: 'Ayman',
    role: 'Backend & API Systems',
    bio: 'Builds role-based portal endpoints, eligibility checks, and database workflows.',
    image: 'https://avatars.githubusercontent.com/u/221862112?v=4',
    fallbackImage: '/images/team/ayman.svg',
    socials: {
      linkedin: 'https://www.linkedin.com/in/ayman-jamal7/',
      github: 'https://github.com/AymanJamal7',
      instagram: 'https://www.instagram.com'
    }
  },
  {
    name: 'Amrit',
    role: 'UI/UX & Design',
    bio: 'Crafts the calm academic design tokens, typography hierarchy, and responsive layouts.',
    image: 'https://avatars.githubusercontent.com/u/138011041?v=4',
    fallbackImage: '/images/team/amrit.svg',
    socials: {
      linkedin: 'https://www.linkedin.com/in/aamriitt/',
      github: 'https://github.com/aamriitt',
      instagram: 'https://www.instagram.com'
    }
  },
  {
    name: 'Aman',
    role: 'AI Systems & Placement Workflow',
    bio: 'Builds the Admin JD Analyser, Resume AI engine, and placement workflow, covering requirement extraction, candidate ranking, resume analysis, and job-specific tailoring.',
    image: 'https://avatars.githubusercontent.com/u/164198944?v=4',
    fallbackImage: '/images/team/aman.svg',
    socials: {
      linkedin: 'https://www.linkedin.com/in/agarwalaman598/',
      github: 'https://github.com/agarwalaman598',
      instagram: 'https://www.instagram.com'
    }
  }
];

export function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // Honour deep links such as /#how-it-works from the header, footer, or portal pages.
  useEffect(() => {
    if (!location.hash) return undefined;
    const id = location.hash.slice(1);
    const timer = setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => clearTimeout(timer);
  }, [location.hash]);

  return (
    <div className="pf-landing">
      <Header />

      <main>
        {/* HERO SECTION */}
        <section className="pf-hero">
          <div className="container pf-hero__inner">
            <div className="pf-hero__content animate-fade-in">
              <span className="editorial-eyebrow">Your college journey, documented.</span>
              <h1 className="pf-hero__headline">
                Your potential. <span>A story worth building.</span>
              </h1>
              <p className="pf-hero__sub">
                Bring your interests, projects, and achievements together in a living portfolio. Start at admission. Grow with every semester.
              </p>

              <div className="pf-hero__actions">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => navigate('/onboarding')}
                  icon={ArrowRight}
                  iconPosition="right"
                >
                  Begin your journey
                </Button>
                <AndroidDownload />
                <a href="#how-it-works" className="pf-hero__secondary-cta">
                  See how it works
                </a>
              </div>

              <div className="pf-hero__badges">
                <div className="pf-hero-badge-item">
                  <UserCheck size={16} />
                  <span>Made for your college journey</span>
                </div>
                <div className="pf-hero-badge-item">
                  <ShieldCheck size={16} />
                  <span>Privacy by choice</span>
                </div>
              </div>
            </div>

            {/* PRODUCT PREVIEW / VISUAL SECTION */}
            <div id="your-journey" className="pf-hero__visual-container animate-fade-in delay-200">
              <div className="pf-preview-card">
                <div className="pf-preview-card__toolbar">
                  <span><span className="pf-preview-live-dot" /> Your living record</span>
                  <span>Example profile</span>
                </div>
                {/* Visual Card Header */}
                <div className="pf-preview-card__top">
                  <div className="pf-preview-card__avatar" aria-hidden="true">
                    <User size={28} strokeWidth={1.6} />
                  </div>
                  <div className="pf-preview-card__meta">
                    <h3 className="pf-preview-card__name">Akarshan Gupta</h3>
                    <p className="pf-preview-card__enrollment">
                      <span>Computer Science</span>
                      <span>Class of 2027</span>
                    </p>
                  </div>
                  <Badge variant="sage" size="sm">Journey in progress</Badge>
                </div>

                {/* Example interests and milestone */}
                <div className="pf-preview-card__body">
                  <div className="pf-preview-section">
                    <span className="pf-preview-label">Interests & ambitions</span>
                    <div className="pf-preview-tags">
                      <span className="pf-preview-tag pf-preview-tag--green">
                        <Sparkles size={12} /> Artificial Intelligence
                      </span>
                      <span className="pf-preview-tag">Human-Computer Interaction</span>
                      <span className="pf-preview-tag">Open Source</span>
                    </div>
                  </div>

                  <div className="pf-preview-section">
                    <span className="pf-preview-label">A milestone to remember</span>
                    <div className="pf-preview-milestone">
                      <div className="pf-preview-milestone__icon">
                        <Award size={16} />
                      </div>
                      <div>
                        <p className="pf-preview-milestone__title">Inter-college hackathon finalist</p>
                        <span className="pf-preview-milestone__sub">Smart campus project • 2026</span>
                      </div>
                    </div>
                  </div>

                  <div className="pf-preview-timeline-hint">
                    <div className="pf-preview-timeline-dot" />
                    <span>Learning, building, and finding what comes next.</span>
                  </div>
                </div>
              </div>

              <p className="pf-preview-caption">A little curiosity. A new experience. A story that keeps growing.</p>
            </div>
          </div>
        </section>

        {/* MORE THAN A REGISTRATION SECTION */}
        <section className="pf-section pf-features-section">
          <div className="container">
            <div className="pf-section-header">
              <span className="editorial-eyebrow">More than a resume</span>
              <h2 className="pf-section-title">Start with what makes you, you.</h2>
              <p className="pf-section-subtitle">
                Your interests, experiences, and ambitions deserve more than a single line on a form. PathfolioApp gives them a place to grow.
              </p>
            </div>

            <div className="pf-features-grid">
              <div className="pf-feature-card animate-fade-in delay-100">
                <div className="pf-feature-card__icon pf-feature-card__icon--forest">
                  <Compass size={22} />
                </div>
                <h3 className="pf-feature-card__title">Your interests</h3>
                <p className="pf-feature-card__desc">
                  Capture the passions, creative crafts, and curiosities you explore beyond lecture halls and exams.
                </p>
              </div>

              <div className="pf-feature-card animate-fade-in delay-200">
                <div className="pf-feature-card__icon pf-feature-card__icon--sage">
                  <Award size={22} />
                </div>
                <h3 className="pf-feature-card__title">Your experiences</h3>
                <p className="pf-feature-card__desc">
                  Log your early achievements, hackathons, volunteer work, and projects from day one of enrollment.
                </p>
              </div>

              <div className="pf-feature-card animate-fade-in delay-300">
                <div className="pf-feature-card__icon pf-feature-card__icon--amber">
                  <Flame size={22} />
                </div>
                <h3 className="pf-feature-card__title">Your ambitions</h3>
                <p className="pf-feature-card__desc">
                  Record the areas you want to explore, from research to entrepreneurship.
                </p>
              </div>

              <div className="pf-feature-card animate-fade-in delay-400">
                <div className="pf-feature-card__icon pf-feature-card__icon--primary">
                  <Layers size={22} />
                </div>
                <h3 className="pf-feature-card__title">Your living record</h3>
                <p className="pf-feature-card__desc">
                  Connect the dots between what you learn, what you do, and where you want to go.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS SECTION */}
        <section id="how-it-works" className="pf-section pf-how-it-works">
          <div className="container">
            <div className="pf-section-header">
              <span className="editorial-eyebrow">How it works</span>
              <h2 className="pf-section-title">Start small. Keep growing.</h2>
              <p className="pf-section-subtitle">
                Pathfolio begins at admission and evolves with you through graduation.
              </p>
            </div>

            <div className="pf-steps-grid">
              {/* Step 1 - ACTIVE */}
              <div className="pf-step-card pf-step-card--active animate-fade-in delay-100">
                <div className="pf-step-card__top">
                  <span className="pf-step-num">01</span>
                  <Badge variant="sage" size="sm">Available Now</Badge>
                </div>
                <h3 className="pf-step-card__title">Begin</h3>
                <p className="pf-step-card__desc">
                  Set up your student profile with a few details about your course, interests, and early achievements.
                </p>
                <div className="pf-step-card__status">
                  <CheckCircle2 size={16} />
                  <span>Guided student onboarding</span>
                </div>
              </div>

              {/* Step 2 */}
              <div className="pf-step-card pf-step-card--active animate-fade-in delay-200">
                <div className="pf-step-card__top">
                  <span className="pf-step-num">02</span>
                  <Badge variant="sage" size="sm">Available Now</Badge>
                </div>
                <h3 className="pf-step-card__title">Build</h3>
                <p className="pf-step-card__desc">
                  Add projects, internships, achievements, and experiences. See your college journey come together in Story Mode.
                </p>
                <div className="pf-step-card__status">
                  <span>Profile builder & Story Mode</span>
                </div>
              </div>

              {/* Step 3 */}
              <div className="pf-step-card pf-step-card--active animate-fade-in delay-300">
                <div className="pf-step-card__top">
                  <span className="pf-step-num">03</span>
                  <Badge variant="sage" size="sm">Available Now</Badge>
                </div>
                <h3 className="pf-step-card__title">Grow</h3>
                <p className="pf-step-card__desc">
                  Build your resume and explore opportunities shared by your placement team, with your experiences ready to show.
                </p>
                <div className="pf-step-card__status">
                  <span>Resumes & placement opportunities</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FOR RECRUITERS & PLACEMENT TEAMS */}
        <section className="pf-section pf-recruiter-section">
          <div className="container">
            <div className="pf-section-header">
              <span className="editorial-eyebrow">For recruiters & placement teams</span>
              <h2 className="pf-section-title">See the person behind the profile.</h2>
              <p className="pf-section-subtitle">
                Share opportunities. Receive relevant referrals. Discover student potential through records curated by the placement team.
              </p>
            </div>

            <div className="pf-recruiter-grid">
              <div className="pf-recruiter-feature animate-fade-in delay-100">
                <div className="pf-recruiter-feature__icon"><BriefcaseBusiness size={20} /></div>
                <h3>Post opportunities</h3>
                <p>Submit roles with salary, work mode, and eligibility criteria. The placement team reviews and publishes them to matched students.</p>
              </div>
              <div className="pf-recruiter-feature animate-fade-in delay-200">
                <div className="pf-recruiter-feature__icon"><Users size={20} /></div>
                <h3>Receive curated candidates</h3>
                <p>Receive student profiles matched and shared by the placement team, with the context you need to review them.</p>
              </div>
              <div className="pf-recruiter-feature animate-fade-in delay-300">
                <div className="pf-recruiter-feature__icon"><FileSearch size={20} /></div>
                <h3>Review living records</h3>
                <p>Explore the projects, interests, achievements, and experience behind each candidate’s resume.</p>
              </div>
              <div className="pf-recruiter-feature animate-fade-in delay-400">
                <div className="pf-recruiter-feature__icon"><Building2 size={20} /></div>
                <h3>Track your pipeline</h3>
                <p>Review applications to your published roles, share feedback on referrals, and keep the placement team in sync.</p>
              </div>
            </div>

            <div className="pf-recruiter-cta">
              <Button variant="primary" size="md" icon={ArrowRight} iconPosition="right" onClick={() => navigate('/signin?portal=recruiter')}>
                Enter the recruiter portal
              </Button>
              <span>For company recruiters and institutional placement teams.</span>
            </div>
          </div>
        </section>

        {/* PRIVACY & TRUST SECTION */}
        <section id="privacy" className="pf-section pf-privacy-section">
          <div className="container pf-privacy__inner">
            <div className="pf-privacy-card">
              <div className="pf-privacy-card__badge">
                <ShieldCheck size={28} />
              </div>
              <h2 className="pf-privacy-card__title">Your information, your control.</h2>
              <p className="pf-privacy-card__desc">
                Your story belongs to you. Clear choices help you decide what to include.
              </p>

              <div className="pf-privacy-points">
                <div className="pf-privacy-point">
                  <div className="pf-privacy-point__check"><CheckCircle2 size={16} /></div>
                  <div>
                    <strong>Students decide what to share:</strong> Personal background details are optional. Share only what you feel comfortable including.
                  </div>
                </div>

                <div className="pf-privacy-point">
                  <div className="pf-privacy-point__check"><CheckCircle2 size={16} /></div>
                  <div>
                    <strong>Explicit consent required:</strong> Choose whether to include sensitive personal and family details before they are saved.
                  </div>
                </div>

                <div className="pf-privacy-point">
                  <div className="pf-privacy-point__check"><CheckCircle2 size={16} /></div>
                  <div>
                    <strong>No unnecessary identity collection:</strong> Your profile does not need Aadhaar, PAN, or financial card details.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* MEET THE TEAM SECTION */}
        <section id="meet-the-team" className="pf-section pf-team-section">
          <div className="container">
            <div className="pf-section-header">
              <span className="editorial-eyebrow">Meet the team</span>
              <h2 className="pf-section-title">Built by students, guided by mentorship.</h2>
              <p className="pf-section-subtitle">
                One mentor and five builders behind PathfolioApp across web, backend, and Android.
              </p>
            </div>

            <article className="pf-team-mentor">
              <div className="pf-team-mentor__media">
                <img src={TEAM_MENTOR.image} alt={TEAM_MENTOR.name} loading="lazy" />
              </div>
              <div className="pf-team-mentor__body">
                <span className="pf-team-role-pill">
                  <GraduationCap size={14} /> Project Mentor
                </span>
                <h3 className="pf-team-mentor__name">{TEAM_MENTOR.name}</h3>
                <p className="pf-team-mentor__role">{TEAM_MENTOR.role}</p>
                <p className="pf-team-mentor__bio">{TEAM_MENTOR.bio}</p>
              </div>
              <div className="pf-team-socials" aria-label={`${TEAM_MENTOR.name} social links`}>
                <a href={TEAM_MENTOR.socials.linkedin} target="_blank" rel="noreferrer" aria-label={`${TEAM_MENTOR.name} on LinkedIn`}>
                  <Linkedin size={16} />
                </a>
                <a href={TEAM_MENTOR.socials.github} target="_blank" rel="noreferrer" aria-label={`${TEAM_MENTOR.name} on GitHub`}>
                  <Github size={16} />
                </a>
                <a href={TEAM_MENTOR.socials.instagram} target="_blank" rel="noreferrer" aria-label={`${TEAM_MENTOR.name} on Instagram`}>
                  <Instagram size={16} />
                </a>
              </div>
            </article>

            <div className="pf-team-grid">
              {TEAM_MEMBERS.map((member) => (
                <article key={member.name} className="pf-team-card">
                  <a
                    className="pf-team-card__avatar"
                    href={member.socials.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${member.name} on GitHub`}
                    style={{ display: 'block' }}
                  >
                    <img
                      src={member.image}
                      alt={member.name}
                      loading="lazy"
                      onError={e => {
                        const img = e.currentTarget;
                        if (member.fallbackImage && !img.dataset.fallbackApplied) {
                          img.dataset.fallbackApplied = '1';
                          img.src = member.fallbackImage;
                        }
                      }}
                    />
                  </a>
                  <h3 className="pf-team-card__name">{member.name}</h3>
                  <p className="pf-team-card__role">{member.role}</p>
                  <p className="pf-team-card__bio">{member.bio}</p>
                  <div className="pf-team-socials" aria-label={`${member.name} social links`}>
                    <a href={member.socials.linkedin} target="_blank" rel="noreferrer" aria-label={`${member.name} on LinkedIn`}>
                      <Linkedin size={15} />
                    </a>
                    <a href={member.socials.github} target="_blank" rel="noreferrer" aria-label={`${member.name} on GitHub`}>
                      <Github size={15} />
                    </a>
                    <a href={member.socials.instagram} target="_blank" rel="noreferrer" aria-label={`${member.name} on Instagram`}>
                      <Instagram size={15} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FINAL CALL TO ACTION BANNER */}
        <section className="pf-final-cta">
          <div className="container pf-final-cta__inner">
            <span className="editorial-eyebrow">Ready to begin?</span>
            <h2 className="pf-final-cta__title">
              Make room for who you’re becoming.
            </h2>
            <p className="pf-final-cta__sub">
              Start with what you know about yourself. Build the rest as you go.
            </p>
            <Button
              variant="primary"
              size="lg"
              onClick={() => navigate('/onboarding')}
              icon={ArrowRight}
              iconPosition="right"
            >
              Begin your journey
            </Button>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
