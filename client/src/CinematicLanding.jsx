import React, { useEffect, useState } from 'react';
import { ArrowRight, Bot, Cpu, FileSearch, FileText, Fingerprint, Gavel, GitBranch, Menu, ScanSearch, ShieldAlert } from 'lucide-react';
import './cinematic.css';
import { API_BASE_URL } from './config.js';

const API = API_BASE_URL;
const sessionId = () => {
  let id = localStorage.getItem('mystery-session');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('mystery-session', id); }
  return id;
};

function CaseFileCard({file}) {
  const item=file.case;
  const solved=file.status==='solved';
  const status=solved?'SOLVED':file.status==='accused'?'ACCUSED':'IN PROGRESS';
  return <article className={`case-preview ${solved?'case-complete':''}`}>
    <div className="case-preview-id">CASE // {String(item.id||'').slice(-8).toUpperCase()}</div>
    <div className="case-file-main"><h3>{item.caseTitle}</h3><p>{item.location||'Location not recorded'} · {item.category}</p></div>
    <span className="difficulty">{item.difficulty||'UNRATED'}</span><span className="case-status"><i/> {status}</span>
    <div className="case-progress"><span>INVESTIGATION PROGRESS</span><b>{file.progress}%</b><i><em style={{width:`${file.progress}%`}}/></i></div>
    <button onClick={()=>{localStorage.setItem('mystery-case',item.id);window.location.reload();}}>{solved?'REVIEW CASE':'CONTINUE CASE'} <ArrowRight size={14}/></button>
  </article>;
}

const scenarioExamples = [
  { title: 'THE LOCKED ROOM', type: 'MURDER MYSTERY', text: 'A businessman is found dead inside his locked study. Four suspects were present that night. CCTV footage has a mysterious gap, and an important document is missing.' },
  { title: 'THE MISSING DIAMOND', type: 'HEIST', text: 'A priceless diamond disappears from a luxury hotel vault. Three staff members had access, but their statements do not match the security records.' },
  { title: 'THE VANISHED WITNESS', type: 'DISAPPEARANCE', text: 'A key witness disappears just before an important court hearing. Their last known location, phone records, and messages contain suspicious clues.' },
];

export default function CinematicLanding({ form, setForm, busy, onSubmit }) {
  const [caseFiles, setCaseFiles] = useState([]);
  const [caseFilesLoading, setCaseFilesLoading] = useState(true);
  const [caseFilesError, setCaseFilesError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [exampleLoaded, setExampleLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API}/api/investigations`, { headers: { 'x-session-id': sessionId() } })
      .then(response => response.ok ? response.json() : Promise.reject(new Error('Case list unavailable')))
      .then(data => { if (active) setCaseFiles(data.investigations || []); })
      .catch(() => { if (active) setCaseFilesError(true); })
      .finally(() => { if (active) setCaseFilesLoading(false); });
    return () => { active = false; };
  }, []);

  const features = [
    [Cpu, 'AI-GENERATED MYSTERY CASES', 'Build a complete, original case around your chosen scenario.'],
    [FileSearch, 'DIGITAL EVIDENCE ANALYSIS', 'Inspect documents, conversations, images and forensic records.'],
    [ScanSearch, 'SUSPECT INVESTIGATION', 'Compare profiles, alibis and statements across the case.'],
    [GitBranch, 'INTERACTIVE TIMELINE', 'Reconstruct events and find contradictions in the sequence.'],
    [Bot, 'AI DETECTIVE ASSISTANT', 'Ask evidence-grounded questions with cited case materials.'],
    [Gavel, 'EVIDENCE-BASED VERDICT', 'Submit an accusation supported by facts from the file.'],
  ];

  const closeMenu = () => setMenuOpen(false);
  const activeCases = caseFiles.filter(file => file.status !== 'solved');
  const completedCases = caseFiles.filter(file => file.status === 'solved');

  return <div className="cinematic-landing">
    <header className="cinema-nav">
      <a className="cinema-brand" href="#home" aria-label="AI Mystery Room home"><img src="/mystery-room-logo.webp" alt="AI Mystery Room"/><b>AI MYSTERY ROOM</b></a>
      <button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Menu size={20}/></button>
      <nav className={menuOpen ? 'open' : ''}>
        <a href="#home" onClick={closeMenu}>HOME</a><a href="#how" onClick={closeMenu}>HOW IT WORKS</a><a href="#cases" onClick={closeMenu}>CASE FILES</a><a href="#features" onClick={closeMenu}>FEATURES</a>
        <a className="nav-cta" href="#create" onClick={closeMenu}>START INVESTIGATING <ArrowRight size={14}/></a>
      </nav>
    </header>

    <section className="cinema-hero" id="home">
      <video className="hero-video" autoPlay muted loop playsInline preload="metadata" aria-hidden="true"><source src="/videos/detective-background.mp4" type="video/mp4"/></video>
      <div className="hero-shade"/><div className="hero-grain"/><div className="hero-corner corner-tl"/><div className="hero-corner corner-br"/>
      <div className="hero-content">
        <div className="cinema-overline"><i/> INTELLIGENCE <span>•</span> INVESTIGATION <span>•</span> ARTIFICIAL INTELLIGENCE</div>
        <h1>EVERY CRIME<br/>HAS A <em>SECRET.</em></h1>
        <p>Step into the investigation. Examine evidence, connect hidden clues,<br className="desktop-break"/> question suspects and uncover the truth.</p>
        <div className="hero-actions"><a className="hero-primary" href="#create">START INVESTIGATION <ArrowRight size={17}/></a><a className="hero-secondary" href="#cases">EXPLORE CASE FILES</a></div>
        <div className="system-status"><span><i/> SYSTEM STATUS: ONLINE</span><span>INVESTIGATION ENGINE: ACTIVE</span></div>
      </div>
      <a className="scroll-cue" href="#how"><span/> SCROLL TO INVESTIGATE</a><div className="hero-index">MR // 001</div>
    </section>

    <main className="cinema-main">
      <section id="how" className="cinema-section process-section"><div className="section-heading"><div><span className="section-code">01 / INVESTIGATION PROTOCOL</span><h2>HOW INVESTIGATION WORKS</h2></div><p>Every detail belongs to a larger picture.<br/>The investigation is yours to lead.</p></div>
        <div className="process-grid"><article><b>01</b><ScanSearch/><h3>EXAMINE THE CASE</h3><p>Review the crime scene, victim profile and available information.</p></article><article><b>02</b><GitBranch/><h3>CONNECT THE EVIDENCE</h3><p>Analyze documents, CCTV, conversations, timelines and suspect statements.</p></article><article><b>03</b><Gavel/><h3>REVEAL THE TRUTH</h3><p>Identify the culprit and submit an evidence-backed accusation.</p></article></div>
      </section>

      <section id="features" className="cinema-section features-section"><div className="section-heading"><div><span className="section-code">02 / SYSTEM CAPABILITIES</span><h2>INVESTIGATION FEATURES</h2></div></div><div className="feature-grid">{features.map(([Icon, title, description]) => <article key={title}><Icon/><h3>{title}</h3><p>{description}</p><span className="feature-mark">↗</span></article>)}</div></section>

      <section id="cases" className="cinema-section case-section"><div className="section-heading"><div><span className="section-code">03 / YOUR INVESTIGATION FILES</span><h2>MY CASES</h2></div><span className="case-access">PRIVATE TO THIS SESSION</span></div>
        {caseFilesLoading ? <div className="case-empty case-loading"><span className="case-loader"/><div><b>OPENING CASE ARCHIVE</b><p>Checking this investigation session…</p></div></div> : caseFilesError ? <div className="case-empty"><FileText/><div><b>CASE ARCHIVE UNAVAILABLE</b><p>Your saved cases could not be loaded. Try again when the case server is available.</p></div></div> : caseFiles.length ? <div className="case-archive-groups"><section className="case-archive-group"><div className="case-group-title"><h3>ACTIVE INVESTIGATIONS</h3><span>{activeCases.length.toString().padStart(2,'0')}</span></div>{activeCases.length?<div className="case-file-grid">{activeCases.map(file=><CaseFileCard key={file.case.id} file={file}/>)}</div>:<p className="case-group-empty">No open investigations. Start a new case when you are ready.</p>}</section><section className="case-archive-group"><div className="case-group-title"><h3>COMPLETED CASES</h3><span>{completedCases.length.toString().padStart(2,'0')}</span></div>{completedCases.length?<div className="case-file-grid">{completedCases.map(file=><CaseFileCard key={file.case.id} file={file}/>)}</div>:<p className="case-group-empty">Solved investigations will be filed here.</p>}</section></div> : <div className="case-empty"><FileText/><div><b>NO CASE FILES YET</b><p>Generated cases will appear here with saved progress and verdict status.</p></div><a href="#create">START INVESTIGATION <ArrowRight size={14}/></a></div>}
      </section>

      <section className="final-cta"><span className="section-code">04 / YOUR INVESTIGATION BEGINS HERE</span><h2>THE TRUTH IS HIDDEN<br/>IN THE <em>DETAILS.</em></h2><p>Every clue matters. Every suspect has a story. Are you ready to solve the case?</p><a className="hero-primary" href="#create">BEGIN YOUR INVESTIGATION <ArrowRight size={17}/></a></section>

      <section id="create" className="create-section"><div className="create-intro"><span className="section-code">NEW CASE // INITIALIZE</span><h2>OPEN AN INVESTIGATION.</h2><p>Define the scenario. The investigation engine will assemble the case file.</p><div className="create-status"><i/> SYSTEM READY <span>GEMINI CASE ENGINE</span></div></div>
        <div className="form-card"><div className="form-head"><div><div className="eyebrow"><span className="gold-dot"/> CASE CREATION</div><h2>Configure case parameters</h2></div><span className="step-num">01 <i>/</i> 01</span></div>
          <form onSubmit={onSubmit}><div className="scenario-label-row"><label htmlFor="case-scenario" className="field-label">THE SCENARIO <span>REQUIRED</span></label><button className="try-example" type="button" aria-expanded={showExamples} aria-controls="scenario-example-picker" onClick={() => setShowExamples(open => !open)}>Not sure what to write? Try an example <span aria-hidden="true">{showExamples?'−':'+'}</span></button></div>{showExamples&&<div className="example-picker" id="scenario-example-picker" aria-label="Choose a scenario example"><div className="example-picker-heading">CHOOSE A STARTING POINT</div>{scenarioExamples.map(example=><button key={example.title} type="button" className="example-option" onClick={() => {setForm(current => ({...current,scenario:example.text}));setShowExamples(false);setExampleLoaded(true);}}><span>{example.type}</span><b>{example.title}</b><small>{example.text}</small></button>)}</div>}<textarea id="case-scenario" maxLength={1200} minLength={20} placeholder="A businessman was found dead inside his locked office. Four people had access to the room, and the CCTV stopped working that night..." value={form.scenario} onChange={e => {setForm({...form, scenario:e.target.value});setExampleLoaded(false);}}/><div className="field-meta"><span>Describe a mysterious incident. The AI will build the case, and you’ll investigate to uncover the truth.</span><span>{form.scenario.length} / 1,200</span></div>{exampleLoaded&&<div className="example-confirmation" role="status">Example loaded — edit it if you like.</div>}
            <div className="form-grid"><div><label className="field-label">CASE TYPE</label><select value={form.category} onChange={e => setForm({...form, category:e.target.value})}>{['Murder Mystery','Theft','Disappearance','Corporate Espionage','Cyber Mystery','General Mystery'].map(x => <option key={x}>{x}</option>)}</select></div><div><label className="field-label">DIFFICULTY</label><select value={form.difficulty} onChange={e => setForm({...form, difficulty:e.target.value})}>{['Easy','Medium','Hard','Expert'].map(x => <option key={x}>{x}</option>)}</select></div><div><label className="field-label">SUSPECTS</label><select value={form.suspectCount} onChange={e => setForm({...form, suspectCount:e.target.value})}>{[3,4,5,6].map(x => <option key={x} value={x}>{x} suspects</option>)}</select></div><div><label className="field-label">COMPLEXITY</label><select value={form.complexity} onChange={e => setForm({...form, complexity:e.target.value})}>{['Basic','Moderate','Complex'].map(x => <option key={x}>{x}</option>)}</select></div></div>
            <button className="generate-button" disabled={busy}>{busy ? <>BUILDING YOUR CASE...</> : <>GENERATE CASE FILE <ArrowRight size={17}/></>}</button><div className="form-foot"><span><ShieldAlert size={13}/> FICTIONAL EVIDENCE ONLY</span><span>GEMINI-POWERED</span></div>
          </form>
        </div>
      </section>
    </main>

    <footer className="cinema-footer"><a className="cinema-brand" href="#home" aria-label="AI Mystery Room home"><img src="/mystery-room-logo.webp" alt="AI Mystery Room"/><b>AI MYSTERY ROOM</b></a><p>A digital investigation environment for curious minds.</p><nav><a href="#how">HOW IT WORKS</a><a href="#cases">CASE FILES</a><a href="#features">FEATURES</a></nav><small>© 2026 AI MYSTERY ROOM. ALL RIGHTS RESERVED.</small></footer>
  </div>;
}
