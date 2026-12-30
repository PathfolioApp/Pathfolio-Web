import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Header } from '../../../components/layout/Header';
import { Footer } from '../../../components/layout/Footer';
import './PolicyPages.css';

import { policyContent } from '../../../../../shared/content/policies.mjs';

function PolicyPage({ type }) {
  const content = policyContent[type];
  return <div className="pf-policy-shell"><Header /><main className="pf-policy-page"><div className="container-narrow"><Link className="pf-policy-back" to="/"><ArrowLeft size={16} /> Back to PathfolioApp</Link><div className="pf-policy-heading"><span className="editorial-eyebrow">{content.eyebrow}</span><h1>{content.title}</h1><p>{content.intro}</p></div><div className="pf-policy-notice"><ShieldCheck size={18} /><span>This product policy is a working public summary and should receive jurisdiction-specific legal review before production publication.</span></div><div className="pf-policy-sections">{content.sections.map(([title, body]) => <section key={title}><h2>{title}</h2><p>{body}</p></section>)}</div><p className="pf-policy-contact">Questions about your information? <Link to="/signin">Sign in to manage your record</Link> or contact your PathfolioApp administrator.</p></div></main><Footer /></div>;
}

export const PrivacyPolicyPage = () => <PolicyPage type="privacy" />;
export const TermsPage = () => <PolicyPage type="terms" />;
export const CookiePolicyPage = () => <PolicyPage type="cookies" />;
