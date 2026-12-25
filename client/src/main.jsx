import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowLeft, ArrowRight, AudioLines, BadgeCheck, Check, ChevronDown, ChevronRight, Clock3, Fingerprint, FileText, Image as ImageIcon, Lightbulb, Link2, MapPin, MessageCircle, Mic2, Plus, ScanSearch, Search, Send, ShieldAlert, Sparkles, Star, Target, UserRound, Users, Video, X } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import './styles.css';
import './workspace.css';
import CinematicLanding from './CinematicLanding.jsx';
import EvidenceBoard from './EvidenceBoard.jsx';
import CaseRoom from './CaseRoom.jsx';
import { API_BASE_URL } from './config.js';

const API = API_BASE_URL;
const getSession = () => { let id = localStorage.getItem('mystery-session'); if (!id) { id = crypto.randomUUID(); localStorage.setItem('mystery-session', id); } return id; };
async function api(path, options={}) {
 let response;
 try {
  response=await fetch(`${API}/api${path}`,{...options,signal:options.signal||AbortSignal.timeout(options.timeoutMs||150000),headers:{'Content-Type':'application/json','x-session-id':getSession(),...(options.headers||{})}});
 } catch(error) {
  if(error.name==='TimeoutError'||error.name==='AbortError') throw new Error('Case generation took too long. Check the backend logs and try again.');
  throw new Error(`Cannot reach the Mystery Room server${API ? ` at ${API}` : ''}. Check the backend URL and try again.`);
 }
 const raw=await response.text();
 let data={};
 try { data=raw?JSON.parse(raw):{}; } catch { data={}; }
 if(!response.ok){
  const reference=data.requestId?` (Reference: ${data.requestId})`:'';
  const retryHeader=Number(response.headers.get('Retry-After'));
  const retrySeconds=Number(data.retryAfterSeconds)|| (Number.isFinite(retryHeader)&&retryHeader>0?retryHeader:0);
  const message=response.status===429
   ? `The server is receiving too many requests. Please wait ${retrySeconds||60} seconds, then try again.`
   : (data.error||`Server returned HTTP ${response.status}. Check the backend logs.`);
  const error=new Error(`${message}${reference}`);
  error.status=response.status;
  error.retryAfterSeconds=retrySeconds;
  throw error;
 }
 return data;
}
const navItems=[['overview','Case room',Fingerprint],['connections','Evidence board',Link2],['suspects','Suspects',Users],['timeline','Timeline',Activity],['assistant','Case assistant',Sparkles],['accusation','Final accusation',Target]];
const typeIcon={chat:MessageCircle,image:ImageIcon,cctv:Video,witness:Mic2,document:FileText,call_log:AudioLines,location:MapPin,physical:Fingerprint,timeline:Clock3};
const typeLabel={chat:'Chat messages',image:'Image evidence',cctv:'Simulated CCTV',witness:'Witness statement',document:'Document',call_log:'Call log',location:'Location record',physical:'Physical evidence',timeline:'Timeline record'};
function App(){
 const requestInFlight=useRef(false);
 const generateInFlight=useRef(false);
 const assistantInFlight=useRef(false);
 const notesSaveTimer=useRef(null);
 const [caseData,setCaseData]=useState(null),[suspects,setSuspects]=useState([]),[evidence,setEvidence]=useState([]),[timeline,setTimeline]=useState([]),[progress,setProgress]=useState({}),[page,setPage]=useState('landing'),[section,setSection]=useState('overview'),[busy,setBusy]=useState(false),[assistantBusy,setAssistantBusy]=useState(false),[assistantError,setAssistantError]=useState(''),[selectedEvidence,setSelectedEvidence]=useState(null),[query,setQuery]=useState(''),[notes,setNotes]=useState(''),[notesSaveState,setNotesSaveState]=useState('saved'),[answer,setAnswer]=useState(''),[question,setQuestion]=useState(''),[chat,setChat]=useState([]),[selected,setSelected]=useState([]),[guidedMode,setGuidedMode]=useState(()=>localStorage.getItem('mystery-guided-mode')!=='off'),[form,setForm]=useState({scenario:'',category:'Murder Mystery',difficulty:'Medium',suspectCount:4,complexity:'Moderate'});
 const refresh=async id=>{const [c,s,e,t,p]=await Promise.all([api(`/cases/${id}`),api(`/cases/${id}/suspects`),api(`/cases/${id}/evidence`),api(`/cases/${id}/timeline`),api(`/investigations/${id}`)]);setCaseData(c.case);setSuspects(s.suspects);setEvidence(e.evidence);setTimeline(t.timeline);setProgress(p);setNotes(p.notes||'');setNotesSaveState('saved');setChat(Array.isArray(p.assistantConversation)?p.assistantConversation:[]);setQuestion('');setAssistantError('');setPage('room');};
 useEffect(()=>{const id=localStorage.getItem('mystery-case');if(id)refresh(id).catch(()=>localStorage.removeItem('mystery-case'));},[]);
 useEffect(()=>()=>clearTimeout(notesSaveTimer.current),[]);
 const generate=async e=>{e.preventDefault();if(generateInFlight.current)return;if(form.scenario.trim().length<20)return toast.error('Add a little more detail (at least 20 characters).');generateInFlight.current=true;setBusy(true);try{const d=await api('/cases/generate',{method:'POST',body:JSON.stringify({...form,suspectCount:Number(form.suspectCount)})});localStorage.setItem('mystery-case',d.case.id);setCaseData(d.case);setSuspects(d.suspects);setEvidence(d.evidence);setTimeline(d.timeline);setProgress({});setNotes('');setChat([]);setQuestion('');setAssistantError('');setSection('overview');setPage('room');toast.success('Your case file is ready.');}catch(err){toast.error(err.message);}finally{generateInFlight.current=false;setBusy(false);}};
 const saveNotes=value=>{setNotes(value);setNotesSaveState('saving');clearTimeout(notesSaveTimer.current);notesSaveTimer.current=setTimeout(async()=>{if(!caseData?.id)return;try{await api(`/investigations/${caseData.id}/notes`,{method:'POST',body:JSON.stringify({notes:value})});setNotesSaveState('saved');}catch{setNotesSaveState('error');}},600);};
 const linkEvidence=async(ev,suspectId='',note='',important=false)=>{try{const d=await api(`/investigations/${caseData.id}/links`,{method:'POST',body:JSON.stringify({evidenceId:ev.evidenceId,suspectId,note,important})});setProgress(p=>({...p,...d}));toast.success(important?'Evidence marked important':'Connection saved');}catch(err){toast.error(err.message);}};
 const setEvidenceMarker=async(ev,marked)=>{try{const d=await api(`/investigations/${caseData.id}/markers`,{method:'POST',body:JSON.stringify({evidenceId:ev.evidenceId,marked})});setProgress(p=>({...p,...d}));toast.success(marked?'Evidence marked important':'Evidence marker removed');}catch(err){toast.error(err.message);}};
 const saveBoardConnection=async(fromId,toId,note)=>{try{const d=await api(`/investigations/${caseData.id}/connections`,{method:'POST',body:JSON.stringify({fromId,toId,note})});setProgress(p=>({...p,...d}));toast.success('Theory connection saved');return {ok:true};}catch(err){toast.error(err.message);return {ok:false,error:err.message};}};
 const editBoardConnection=async(id,note)=>{try{const d=await api(`/investigations/${caseData.id}/connections/${id}`,{method:'PATCH',body:JSON.stringify({note})});setProgress(p=>({...p,...d}));toast.success('Theory note updated');return {ok:true};}catch(err){toast.error(err.message);return {ok:false,error:err.message};}};
 const removeBoardConnection=async id=>{try{const d=await api(`/investigations/${caseData.id}/connections/${id}`,{method:'DELETE'});setProgress(p=>({...p,...d}));toast.success('Theory connection removed');return {ok:true};}catch(err){toast.error(err.message);return {ok:false,error:err.message};}};
 const removeSavedLink=async id=>{try{const d=await api(`/investigations/${caseData.id}/links/${id}`,{method:'DELETE'});setProgress(p=>({...p,...d}));toast.success('Legacy link removed');return {ok:true};}catch(err){toast.error(err.message);return {ok:false,error:err.message};}};
 const markEvidenceReviewed=item=>{if(!caseData?.id||!item?.evidenceId||progress.reviewedEvidence?.includes(item.evidenceId))return;api(`/investigations/${caseData.id}/review`,{method:'POST',body:JSON.stringify({kind:'evidence',id:item.evidenceId})}).then(d=>setProgress(p=>({...p,...d}))).catch(()=>{});};
 const inspectEvidence=item=>{setSelectedEvidence(item);if(!progress.reviewedEvidence?.includes(item.evidenceId))api(`/investigations/${caseData.id}/review`,{method:'POST',body:JSON.stringify({kind:'evidence',id:item.evidenceId})}).then(d=>setProgress(p=>({...p,...d}))).catch(()=>{});};
 const askQuestion=async rawQuestion=>{
  const q=String(rawQuestion??'').trim();
  if(!q){setAssistantError('Enter a question before sending.');return;}
  if(q.length<3){setAssistantError('Ask a slightly longer question (at least 3 characters).');return;}
  if(q.length>1000){setAssistantError('Please keep your question under 1,000 characters.');return;}
  if(!caseData?.id||assistantInFlight.current)return;
  const pendingId=crypto.randomUUID();
  assistantInFlight.current=true;
  setAssistantError('');
  setQuestion('');
  setChat(current=>[...(Array.isArray(current)?current:[]),{role:'user',content:q,localId:pendingId}]);
  setAssistantBusy(true);
  try{
   const d=await api(`/ai/${caseData.id}/ask`,{method:'POST',body:JSON.stringify({question:q})});
   const reply=typeof d?.answer==='string'?d.answer.trim():'';
   if(!reply)throw new Error('The detective assistant returned an empty response. Please try again.');
   const validIds=new Set(evidence.map(item=>item.evidenceId));
   const citedEvidence=Array.isArray(d.citedEvidence)?[...new Set(d.citedEvidence.filter(id=>typeof id==='string'&&validIds.has(id)))]:[];
   setChat(current=>[...(Array.isArray(current)?current:[]),{role:'assistant',content:reply,citedEvidence,confidence:d.confidence}]);
  }catch(err){
   setChat(current=>(Array.isArray(current)?current:[]).filter(item=>item.localId!==pendingId));
   setQuestion(q);
   const msg=err?.message||'Unable to reach the detective assistant. Please try again.';
   setAssistantError(msg);
   toast.error(msg);
  }finally{
   assistantInFlight.current=false;
   setAssistantBusy(false);
  }
 };
 const submitQuestion=e=>{e.preventDefault();askQuestion(question);};
 const filtered=evidence.filter(x=>`${x.title} ${x.description} ${x.type}`.toLowerCase().includes(query.toLowerCase()));
 const solved=progress.accusation?.correct;
 if(page==='landing')return <><Toaster position="top-right"/><CinematicLanding form={form} setForm={setForm} busy={busy} onSubmit={generate}/></>;
 const count=progress.markedEvidence?.length||0;
 const toggleGuidance=()=>setGuidedMode(current=>{const next=!current;localStorage.setItem('mystery-guided-mode',next?'on':'off');return next;});
 return <div className="app-shell"><Toaster position="top-right"/><aside className="sidebar"><a className="brand" href="#case-home" onClick={e=>{e.preventDefault();setSection('overview');}} aria-label="AI Mystery Room investigation room"><div className="brand-mark"><img src="/mystery-room-logo.webp" alt=""/></div><div><b>THE MYSTERY ROOM</b><small>INVESTIGATION SYSTEM</small></div></a><div className="case-badge"><span className="status-dot"/> ACTIVE INVESTIGATION <span className="case-code">{String(caseData?.id||'').slice(-5).toUpperCase()}</span></div><nav aria-label="Investigation sections">{navItems.map(([id,label,Icon])=><button className={`nav-link ${section===id?'active':''}`} key={id} onClick={()=>{setSection(id);setQuery('');}} aria-current={section===id?'page':undefined}><Icon size={17}/><span>{label}</span>{id==='evidence'&&<em>{evidence.length}</em>}</button>)}</nav><div className="sidebar-bottom"><div className="fiction-note"><ShieldAlert size={15}/><span>All case materials are fictional and AI-generated.</span></div><button className="new-case" onClick={()=>{localStorage.removeItem('mystery-case');setPage('landing');}}>ï¼‹ New investigation</button><div className="user-mini"><div className="user-circle">D</div><span>Detective<br/><small>Independent investigator</small></span><ChevronDown size={15}/></div></div></aside>
 <main className="main-area"><header className="topbar"><div className="crumb"><span>INVESTIGATIONS</span><ChevronRight size={13}/><b>{caseData?.caseTitle}</b></div><div className="top-actions"><span className={`status-pill ${progress.status==='solved'||progress.accusation?.correct?'status-solved':''}`}><i/> {progress.status==='solved'||progress.accusation?.correct?'CASE SOLVED':progress.status==='accused'?'ACCUSED':'CASE IN PROGRESS'}</span><button className={`guidance-toggle ${guidedMode?'is-on':''}`} onClick={toggleGuidance} aria-pressed={guidedMode} title="Toggle beginner guidance"><Lightbulb size={14}/><span>GUIDANCE {guidedMode?'ON':'OFF'}</span></button><button className="icon-button" title="Search evidence" onClick={()=>{setSection('evidence');document.getElementById('evidence-search')?.focus();}}><Search size={17}/></button><div className="avatar-small">D</div></div></header><div className="workspace"><div className="page-heading"><div><div className="eyebrow"><span>CASE FILE</span><span>Â·</span><span>{caseData?.category?.toUpperCase()}</span></div><h1>{section==='overview'?'Investigation room':navItems.find(i=>i[0]===section)?.[1]}</h1><p>{caseData?.caseTitle} <span className="muted">/ {caseData?.location}</span></p></div><div className="heading-right"><span className="difficulty">{caseData?.difficulty} difficulty</span><span className="time-chip"><Clock3 size={14}/> {progress.status==='solved'||progress.accusation?.correct?'Investigation solved':progress.status==='accused'?'Accusation recorded':'Investigation in progress'}</span></div></div>
 {section==='overview'&&<CaseRoom guided={guidedMode} caseData={caseData} suspects={suspects} evidence={evidence} timeline={timeline} setSection={setSection} setSelectedEvidence={inspectEvidence} progress={progress}/>}
 {section==='suspects'&&<Suspects suspects={suspects} evidence={evidence} timeline={timeline} progress={progress} setProgress={setProgress} caseId={caseData.id} setSelectedEvidence={inspectEvidence}/>}
 {section==='evidence'&&<EvidenceRoom caseId={caseData.id} evidence={filtered} allEvidence={evidence} query={query} setQuery={setQuery} setSelected={inspectEvidence} marked={progress.markedEvidence||[]} setEvidenceMarker={setEvidenceMarker}/>}
 {section==='timeline'&&<Timeline timeline={timeline} evidence={evidence} suspects={suspects} setSelected={inspectEvidence} reviewed={progress.reviewedTimeline||[]} onReview={async index=>{try{const d=await api(`/investigations/${caseData.id}/review`,{method:'POST',body:JSON.stringify({kind:'timeline',id:index})});setProgress(p=>({...p,...d}));}catch(err){toast.error(err.message);}}}/>}
 {section==='connections'&&<EvidenceBoard caseData={caseData} evidence={evidence} suspects={suspects} timeline={timeline} links={progress.linkedEvidence||[]} boardConnections={progress.boardConnections||[]} marked={progress.markedEvidence||[]} reviewedEvidence={progress.reviewedEvidence||[]} onConnect={saveBoardConnection} onEdit={editBoardConnection} onRemove={removeBoardConnection} onRemoveLink={removeSavedLink} notes={notes} saveNotes={saveNotes} notesSaveState={notesSaveState} onInspect={inspectEvidence} onMarkReviewed={markEvidenceReviewed}/>}
 {section==='assistant'&&<AssistantErrorBoundary key={caseData?.id||'assistant'} resetKey={section}><Assistant chat={chat} question={question} setQuestion={setQuestion} submitQuestion={submitQuestion} askQuestion={askQuestion} busy={assistantBusy} error={assistantError} onDismissError={()=>setAssistantError('')} evidence={evidence} setSelected={inspectEvidence}/></AssistantErrorBoundary>}
 {section==='accusation'&&<Accusation caseData={caseData} suspects={suspects} evidence={evidence} progress={progress} busy={busy} onAccuse={async payload=>{if(requestInFlight.current)return;requestInFlight.current=true;setBusy(true);try{const d=await api(`/investigations/${caseData.id}/accuse`,{method:'POST',body:JSON.stringify(payload)});setProgress(p=>({...p,accusation:{...payload,correct:d.correct,result:d.result},score:d.score,status:d.status,progressMetrics:d.progressMetrics}));toast.success(d.correct?'Case solved.':'Accusation recorded.');}catch(e){toast.error(e.message);}finally{requestInFlight.current=false;setBusy(false);}}} onReveal={async()=>{if(requestInFlight.current)return;requestInFlight.current=true;setBusy(true);try{const d=await api(`/investigations/${caseData.id}/reveal`,{method:'POST',body:'{}'});setProgress(p=>({...p,result:d.result,score:d.score,revealed:true,status:d.status}));}catch(e){toast.error(e.message);}finally{requestInFlight.current=false;setBusy(false);}}}/>}
 <footer className="footer"><span>AI MYSTERY ROOM <i>Â·</i> FICTIONAL INVESTIGATION ENVIRONMENT</span><span>CASE ID {String(caseData?.id||'').slice(-8).toUpperCase()}</span></footer></div></main>
 {selectedEvidence&&<EvidenceModal item={selectedEvidence} suspects={suspects} onClose={()=>setSelectedEvidence(null)} onLink={linkEvidence}/>}
 </div>;
}

function Landing({form,setForm,busy,onSubmit}){return <div className="landing"><Toaster position="top-right"/><div className="landing-noise"/><header className="landing-nav"><div className="brand"><div className="brand-mark"><Fingerprint size={21}/></div><div><b>THE MYSTERY ROOM</b><small>AN INTERACTIVE INVESTIGATION</small></div></div><div className="nav-trust"><span><i/> SYSTEM OPERATIONAL</span><a href="#how">HOW IT WORKS <ArrowRight size={13}/></a></div></header><main className="landing-content"><section className="hero"><div className="hero-copy"><div className="overline"><span className="line"/> YOUR NEXT CASE IS WAITING</div><h1>Every mystery<br/>has a <em>truth.</em></h1><p className="hero-sub">Somewhere in the evidence, the story changes.<br/>Your job is to find where.</p><div className="hero-tags"><span><Fingerprint size={15}/> Follow the evidence</span><span><ShieldAlert size={15}/> Question every alibi</span></div><div className="case-stamp"><div className="stamp-lines"><b>CASE 001</b><span>UNSOLVED / YOURS TO OPEN</span></div><div className="stamp-icon"><Target size={26}/></div></div></div><div className="form-card" id="create"><div className="form-head"><div><div className="eyebrow"><span className="gold-dot"/> CASE CREATION</div><h2>Open a new case</h2></div><span className="step-num">01 <i>/</i> 01</span></div><form onSubmit={onSubmit}><label className="field-label">THE SCENARIO <span>REQUIRED</span></label><textarea maxLength={1200} minLength={20} placeholder="A rare manuscript vanished from the city archive during a power outage..." value={form.scenario} onChange={e=>setForm({...form,scenario:e.target.value})}/><div className="field-meta"><span>Set the scene. The AI builds the case.</span><span>{form.scenario.length} / 1,200</span></div><div className="form-grid"><div><label className="field-label">CASE TYPE</label><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Murder Mystery','Theft','Disappearance','Corporate Espionage','Cyber Mystery','General Mystery'].map(x=><option key={x}>{x}</option>)}</select></div><div><label className="field-label">DIFFICULTY</label><select value={form.difficulty} onChange={e=>setForm({...form,difficulty:e.target.value})}>{['Easy','Medium','Hard','Expert'].map(x=><option key={x}>{x}</option>)}</select></div><div><label className="field-label">SUSPECTS</label><select value={form.suspectCount} onChange={e=>setForm({...form,suspectCount:e.target.value})}>{[3,4,5,6].map(x=><option key={x} value={x}>{x} suspects</option>)}</select></div><div><label className="field-label">COMPLEXITY</label><select value={form.complexity} onChange={e=>setForm({...form,complexity:e.target.value})}>{['Basic','Moderate','Complex'].map(x=><option key={x}>{x}</option>)}</select></div></div><button className="generate-button" disabled={busy}>{busy?<><span className="spinner"/> BUILDING YOUR CASE...</>:<>GENERATE CASE FILE <ArrowRight size={17}/></>}</button><div className="form-foot"><span><ShieldAlert size={13}/> FICTIONAL EVIDENCE ONLY</span><span>GEMINI-POWERED</span></div></form></div></section><section id="how" className="how-strip"><div className="strip-title"><span>THE METHOD</span><h3>A case built to be solved.</h3></div><div className="method"><b>01</b><span><Search size={17}/></span><div><strong>Read between the lines</strong><small>Every detail has a reason to be there.</small></div></div><div className="method"><b>02</b><span><Link2 size={17}/></span><div><strong>Connect what you find</strong><small>Statements, timelines, and evidence.</small></div></div><div className="method"><b>03</b><span><Target size={17}/></span><div><strong>Make your accusation</strong><small>Back your theory with the facts.</small></div></div></section><div className="landing-footer"><span>DESIGNED FOR THE CURIOUS AND THE SKEPTICAL</span><span>AI MYSTERY ROOM Â© 2026</span></div></main></div>}

function EvidenceIcon({type}){const I=typeIcon[type]||FileText;return <I size={17}/>}
function evidenceText(item){if(typeof item.content==='string')return item.content;if(item.content==null)return '';try{return JSON.stringify(item.content,null,2);}catch{return String(item.content);}}
function EvidenceContent({item}){
 const content=evidenceText(item)||'No full content was supplied for this record.';
 if(item.type==='chat')return <section className="record-viewer chat-record"><div className="record-viewer-label"><MessageCircle size={15}/> MESSAGE TRANSCRIPT</div><pre>{content}</pre></section>;
 if(item.type==='cctv')return <section className="record-viewer cctv-record"><div className="record-viewer-label"><Video size={15}/> SIMULATED CCTV DESCRIPTION</div><p className="record-viewer-note">This case contains a written camera-record description, not a video clip.</p><pre>{content}</pre></section>;
 if(item.type==='document')return <article className="document-record"><div className="record-viewer-label"><FileText size={15}/> CASE DOCUMENT / {item.evidenceId}</div><pre>{content}</pre></article>;
 if(item.type==='witness')return <blockquote className="witness-record"><div className="record-viewer-label"><Mic2 size={15}/> WITNESS STATEMENT</div><pre>{content}</pre></blockquote>;
 if(item.type==='image')return <section className="record-viewer image-record"><ImageIcon size={24}/><div><b>IMAGE EVIDENCE DESCRIPTION</b><p>{content}</p><small>No image file is attached to this case record.</small></div></section>;
 if(item.type==='call_log')return <section className="record-viewer call-record"><div className="record-viewer-label"><AudioLines size={15}/> CALL RECORD</div><pre>{content}</pre></section>;
 if(item.type==='location')return <section className="record-viewer location-record"><div className="record-viewer-label"><MapPin size={15}/> LOCATION RECORD</div><pre>{content}</pre></section>;
 return <section className="record-viewer"><div className="record-viewer-label"><EvidenceIcon type={item.type}/> {typeLabel[item.type]||'CASE RECORD'}</div><pre>{content}</pre></section>;
}
function EvidenceRoom({caseId,evidence,allEvidence,query,setQuery,setSelected,marked,setEvidenceMarker}){
 const [scanSelection,setScanSelection]=useState([]),[scanResult,setScanResult]=useState(null),[scanBusy,setScanBusy]=useState(false),[scanError,setScanError]=useState('');
 const toggleScanEvidence=id=>{setScanResult(null);setScanError('');setScanSelection(current=>current.includes(id)?current.filter(value=>value!==id):current.length<12?[...current,id]:current);};
 const runForensicScan=async()=>{if(!scanSelection.length||scanBusy)return;setScanBusy(true);setScanError('');try{const result=await api(`/ai/${caseId}/analyse`,{method:'POST',body:JSON.stringify({evidenceIds:scanSelection})});const selectedIds=new Set(scanSelection);setScanResult({...result,insights:(result.insights||[]).map(item=>({...item,evidenceIds:(item.evidenceIds||[]).filter(id=>selectedIds.has(id))})),contradictions:(result.contradictions||[]).map(item=>({...item,evidenceIds:(item.evidenceIds||[]).filter(id=>selectedIds.has(id))}))});}catch(err){setScanError(err.message);}finally{setScanBusy(false);}};
 return <div className="section-layout"><div className="content-panel"><div className="locker-toolbar"><div><div className="section-kicker">CASE MATERIALS</div><h2>Evidence locker <small>({evidence.length} items)</small></h2></div><label className="search-box"><Search size={16}/><input id="evidence-search" placeholder="Search evidence..." value={query} onChange={e=>setQuery(e.target.value)}/><kbd>âŒ˜ K</kbd></label></div><div className="fiction-banner"><ShieldAlert size={15}/><span>FICTIONAL AI-GENERATED CASE RECORDS â€” all previews show content from this case file.</span></div><div className="scan-toolbar"><div><div className="section-kicker">OPTIONAL FORENSIC SCAN</div><p>Analyze selected public records for patterns and possible contradictions.</p></div><div><span>{scanSelection.length} / 12 selected</span><button className="gold-button" disabled={!scanSelection.length||scanBusy} onClick={runForensicScan}>{scanBusy?'ANALYZINGâ€¦':'RUN SCAN'} <ScanSearch size={14}/></button>{scanSelection.length>0&&<button className="clear-scan" onClick={()=>{setScanSelection([]);setScanResult(null);setScanError('');}}>CLEAR</button>}</div></div>{scanError&&<div className="scan-error" role="alert">{scanError}</div>}{scanResult&&<section className="scan-results card" aria-live="polite"><div className="scan-results-head"><div><div className="section-kicker">AI ANALYSIS / VERIFY AGAINST THE SOURCE RECORDS</div><h3>Forensic scan</h3></div><span>CONFIDENCE: {(scanResult.confidence||'unknown').toUpperCase()}</span></div>{scanResult.insights?.length>0&&<div className="scan-result-group"><b>PATTERNS TO REVIEW</b>{scanResult.insights.map((item,index)=><article key={`insight-${index}`}><h4>{item.title}</h4><p>{item.description}</p><EvidenceCitations ids={item.evidenceIds} evidence={allEvidence} setSelected={setSelected}/></article>)}</div>}{scanResult.contradictions?.length>0&&<div className="scan-result-group"><b>POSSIBLE CONTRADICTIONS</b>{scanResult.contradictions.map((item,index)=><article key={`contradiction-${index}`}><p>{item.description}</p><EvidenceCitations ids={item.evidenceIds} evidence={allEvidence} setSelected={setSelected}/></article>)}</div>}{scanResult.nextSteps?.length>0&&<div className="scan-result-group"><b>SUGGESTED NEXT ACTIONS</b><ul>{scanResult.nextSteps.map((step,index)=><li key={`next-${index}`}>{step}</li>)}</ul></div>}<p className="scan-disclaimer">AI suggestions are hypotheses. Confirm each point in the cited case record.</p></section>}<div className="evidence-grid">{evidence.map(ev=><article className="evidence-card card" key={ev.evidenceId}><button className={`ev-art art-${ev.type}`} onClick={()=>setSelected(ev)} aria-label={`Examine ${ev.evidenceId}, ${ev.title}`}><div className="art-top"><span>{ev.evidenceId}</span><span>{typeLabel[ev.type]||ev.type}</span></div><div className="evidence-preview-mark"><EvidenceIcon type={ev.type}/><span>{ev.type==='chat'?'MESSAGE RECORD':ev.type==='cctv'?'CAMERA RECORD':ev.type==='document'?'DOCUMENT':ev.type==='image'?'IMAGE RECORD':ev.type==='call_log'?'CALL RECORD':ev.type==='witness'?'INTERVIEW RECORD':'CASE RECORD'}</span></div><p className="evidence-excerpt">{evidenceText(ev).slice(0,190)||ev.description}</p><span className="preview-open">OPEN RECORD <ArrowRight size={12}/></span></button><div className="evidence-card-body"><div className="evidence-meta"><span>{typeLabel[ev.type]}</span><span className={`reliability rel-${ev.reliability}`}>{ev.reliability} reliability</span></div><h3>{ev.title}</h3><p>{ev.description}</p><button className={`scan-select ${scanSelection.includes(ev.evidenceId)?'selected':''}`} aria-pressed={scanSelection.includes(ev.evidenceId)} onClick={()=>toggleScanEvidence(ev.evidenceId)}>{scanSelection.includes(ev.evidenceId)?'SELECTED FOR SCAN':'SELECT FOR FORENSIC SCAN'}</button><div className="evidence-card-foot"><span><Clock3 size={13}/> {ev.timestamp}</span><button className={marked.includes(ev.evidenceId)?'starred':''} title={marked.includes(ev.evidenceId)?'Remove evidence marker':'Mark important'} aria-pressed={marked.includes(ev.evidenceId)} onClick={()=>setEvidenceMarker(ev,!marked.includes(ev.evidenceId))}><Star size={15} fill={marked.includes(ev.evidenceId)?'currentColor':'none'}/></button><button onClick={()=>setSelected(ev)}>EXAMINE <ArrowRight size={13}/></button></div></div></article>)}</div>{!evidence.length&&<div className="empty-state">No evidence matches that search.</div>}</div><aside className="side-insight"><div className="section-kicker">INVESTIGATORâ€™S NOTE</div><h3>Read the details.</h3><p>Compare timestamps, claimed locations, and what the records confirm. Each preview is drawn from evidence saved with this case.</p><div className="side-divider"/><div className="side-stat"><span>ITEMS IN LOCKER</span><b>{evidence.length.toString().padStart(2,'0')}</b></div><div className="side-stat"><span>MARKED IMPORTANT</span><b>{marked.length.toString().padStart(2,'0')}</b></div></aside></div>;
}
function EvidenceCitations({ids,evidence,setSelected}){return ids?.length?<div className="scan-citations">{ids.map(id=>{const item=evidence.find(record=>record.evidenceId===id);return item?<button key={id} onClick={()=>setSelected(item)}>{id} Â· {item.title}<ChevronRight size={12}/></button>:null;})}</div>:<small className="scan-no-citations">No valid source citation returned.</small>;}

function EvidenceModal({item,suspects,onClose,onLink}){
 const [suspect,setSuspect]=useState(''),[note,setNote]=useState('');
 const closeButton=useRef(null),closeRef=useRef(onClose);closeRef.current=onClose;
 useEffect(()=>{const previouslyFocused=document.activeElement;closeButton.current?.focus();const handleKey=e=>{if(e.key==='Escape')closeRef.current();};window.addEventListener('keydown',handleKey);return()=>{window.removeEventListener('keydown',handleKey);previouslyFocused?.focus?.();};},[item.evidenceId]);
 return <div className="modal-backdrop" onClick={onClose}><div className="evidence-modal card" role="dialog" aria-modal="true" aria-labelledby="evidence-modal-title" onClick={e=>e.stopPropagation()}><button ref={closeButton} className="modal-close" onClick={onClose} aria-label="Close evidence record"><X size={18}/></button><div className="modal-label"><EvidenceIcon type={item.type}/> {item.evidenceId} / {typeLabel[item.type]}</div><h2 id="evidence-modal-title">{item.title}</h2><div className="modal-stamp">FICTIONAL AI-GENERATED CASE RECORD</div><div className="modal-content"><p>{item.description}</p><EvidenceContent item={item}/><div className="modal-facts"><span>DATE / TIME<b>{item.timestamp||'Not recorded'}</b></span><span>RELIABILITY<b>{item.reliability||'Unrated'}</b></span><span>RELATED PERSONS<b>{item.relatedSuspects?.map(id=>suspects.find(s=>s.suspectId===id)?.name||id).join(', ')||'Unspecified'}</b></span></div><p className="relevance"><b>INVESTIGATION RELEVANCE</b><br/>{item.relevance||'No additional relevance note was supplied.'}</p></div><div className="connect-form"><select value={suspect} onChange={e=>setSuspect(e.target.value)} aria-label="Link this evidence to a suspect"><option value="">Link to a suspect (optional)</option>{suspects.map(s=><option key={s.suspectId} value={s.suspectId}>{s.name}</option>)}</select><input value={note} onChange={e=>setNote(e.target.value)} placeholder="Add a theory or observation..." aria-label="Your evidence note"/><button className="gold-button" onClick={()=>{onLink(item,suspect,note,true);onClose();}}>SAVE TO CASE <Plus size={15}/></button></div></div></div>;
}

function Suspects({suspects,evidence,timeline,progress,setProgress,caseId,setSelectedEvidence}) {
 const [active,setActive]=useState(null),[question,setQuestion]=useState(''),[busy,setBusy]=useState(false),[suggestions,setSuggestions]=useState([]);
 const chatRef=useRef(null);
 const history=(progress.suspectConversations||[]).filter(item=>item.suspectId===active?.suspectId);
 useEffect(()=>{if(chatRef.current)chatRef.current.scrollTo({top:chatRef.current.scrollHeight,behavior:'smooth'});},[active?.suspectId,history.length,busy]);
 useEffect(()=>{
  if(!active){setSuggestions([]);return;}
  const related=evidence.filter(item=>item.relatedSuspects?.includes(active.suspectId));
  const theoryEvidence=new Set([...(progress.boardConnections||[]),...(progress.linkedEvidence||[])].filter(item=>item.fromId===active.suspectId||item.toId===active.suspectId||item.suspectId===active.suspectId).flatMap(item=>[item.fromId,item.toId,item.evidenceId]));
  const list=[];
  const add=value=>{if(value&&!list.includes(value)&&list.length<2)list.push(value);};
  related.filter(item=>theoryEvidence.has(item.evidenceId)).forEach(item=>add('How does your account relate to my theory about '+item.title+'?'));
  const event=timeline.find(item=>item.relatedSuspect===active.suspectId);
  if(event)add('How does your account fit the timeline entry at '+event.timestamp+'?');
  if(related[0])add('What can you tell me about '+related[0].title+' ('+related[0].evidenceId+')?');
  add('Where were you that night?');
  add('Who can confirm your alibi?');
  if(active.alibi)add('Can you clarify your stated alibi?');
  const lastAnswer=[...history].reverse().find(item=>item.role==='assistant')?.content;
  if(lastAnswer&&list.length<2)add('Can you clarify your last statement?');
  setSuggestions(list);
 },[active?.suspectId,history.length,history.at(-1)?.content,(progress.boardConnections||[]).length,(progress.linkedEvidence||[]).length]);
 const ask=async(rawQuestion)=>{
  const q=rawQuestion.trim();if(!q||!active||busy)return;
  const pendingId=crypto.randomUUID(),suspectId=active.suspectId;setQuestion('');
  setProgress(p=>({...p,suspectConversations:[...(p.suspectConversations||[]),{suspectId,role:'user',content:q,localId:pendingId}]}));setBusy(true);
  try{
   const d=await api('/ai/'+caseId+'/interrogate',{method:'POST',body:JSON.stringify({question:q,suspectId})});
   setProgress(p=>({...p,interviewedSuspects:d.interviewedSuspects,progressMetrics:d.progressMetrics,suspectConversations:[...(p.suspectConversations||[]).filter(item=>item.localId!==pendingId),{suspectId,role:'assistant',content:d.answer,citedEvidence:d.citedEvidence||[]}]}));
   setSuggestions(d.suggestedQuestions||[]);
  }catch(err){setProgress(p=>({...p,suspectConversations:(p.suspectConversations||[]).filter(item=>item.localId!==pendingId)}));setQuestion(q);toast.error(err.message);}
  finally{setBusy(false);}
 };
 const submit=e=>{e.preventDefault();ask(question);};
 return <div className="suspects-layout"><div className="suspect-list"><div className="section-kicker">PERSONS OF INTEREST</div><h2>Every story has a side.</h2><p className="muted">Review each account. Interview status is saved with this case.</p>{suspects.map((person,index)=><button disabled={busy} className={'suspect-row-card card '+(active?.suspectId===person.suspectId?'selected':'')} key={person.suspectId} onClick={()=>{setActive(person);setQuestion('');}}><div className={'person-avatar avatar-'+index%4}>{person.avatar||person.name.split(' ').map(part=>part[0]).join('')}</div><div><b>{person.name}</b><span>{person.occupation}</span></div>{progress.interviewedSuspects?.includes(person.suspectId)&&<span className="interviewed-mark"><Check size={13}/> INTERVIEWED</span>}<span className={'risk risk-'+person.suspicionLevel}>{person.suspicionLevel} interest</span><ChevronRight size={16}/></button>)}</div>
 {active?<div className="suspect-interrogation"><div className="suspect-detail card"><div className="detail-top"><span className="section-kicker">PROFILE / {active.suspectId}</span><span className={'risk risk-'+active.suspicionLevel}>{active.suspicionLevel} interest</span></div><div className="profile-head"><div className="person-avatar avatar-0 large-avatar">{active.avatar||active.name[0]}</div><div><h2>{active.name}</h2><p>{active.occupation} / {active.age}</p></div></div><div className="profile-interview-state">{progress.interviewedSuspects?.includes(active.suspectId)?'INTERVIEW COMPLETED':'INTERVIEW NOT STARTED'}</div><p className="profile-copy">{active.profile}</p><div className="profile-field"><span>CONNECTION TO CASE</span><p>{active.relationship}</p></div><div className="profile-field"><span>POSSIBLE MOTIVE</span><p>{active.motive}</p></div><div className="profile-field"><span>CLAIMED ALIBI</span><p>{active.alibi}</p></div><div className="profile-field"><span>PERSONALITY</span><p>{active.personality}</p></div><div className="profile-evidence"><div className="section-kicker">RELATED CASE MATERIAL</div>{evidence.filter(item=>item.relatedSuspects?.includes(active.suspectId)).slice(0,4).map(item=><div key={item.evidenceId} className="related-ev"><FileText size={14}/><span>{item.title}</span><small>{item.evidenceId}</small><button aria-label={'Inspect '+item.evidenceId+': '+item.title} onClick={()=>setSelectedEvidence(item)}><Search size={14}/></button></div>)}</div></div>
 <section className="interrogation-panel card"><div className="interrogation-head"><div><div className="section-kicker">RECORDED INTERVIEW / {active.suspectId}</div><h3>Ask {active.name.split(' ')[0]} a question</h3></div><span className="safe-pill"><i/> PUBLIC FACTS ONLY</span></div>
 <div className="interrogation-prompts" aria-label="Suggested interview questions">{suggestions.map(prompt=><button type="button" key={prompt} disabled={busy} onClick={()=>ask(prompt)}>{prompt}<ArrowRight size={12}/></button>)}</div>
 <div className="interrogation-chat" ref={chatRef} aria-live="polite">{!history.length&&<div className="interview-empty"><MessageCircle size={20}/><p>The suspect is ready. Ask about their movements, account, or relationship to the case.</p></div>}{history.map((message,index)=><div className={'interview-line '+message.role} key={message.localId||index+'-'+message.content.slice(0,8)}><small>{message.role==='user'?'DETECTIVE':active.name.toUpperCase()}</small><p>{message.content}</p>{message.role==='assistant'&&message.citedEvidence?.length>0&&<div className="interview-citations">{message.citedEvidence.map(id=>{const item=evidence.find(record=>record.evidenceId===id);return item?<button type="button" key={id} onClick={()=>setSelectedEvidence(item)}>{id} ? {item.title}<Search size={12}/></button>:null;})}</div>}</div>)}{busy&&<div className="thinking"><span/><span/><span/> Considering the question...</div>}</div>
 <form className="assistant-input" onSubmit={submit}><input value={question} onChange={event=>setQuestion(event.target.value)} placeholder={'Question for '+active.name.split(' ')[0]+'...'} disabled={busy}/><button disabled={busy||question.trim().length<3} aria-label="Send interview question"><Send size={16}/></button></form><small className="interview-note">Responses use the public case file. Board links are theories, and hidden solution details stay sealed.</small></section></div>:<div className="suspect-empty card"><Users size={34}/><p>Select a person of interest to review their statement and open an interview.</p></div>}</div>;
}
function Timeline({timeline,evidence,suspects,setSelected,reviewed=[],onReview}){return <div className="timeline-page"><div className="timeline-intro card"><div><div className="section-kicker">RECONSTRUCT THE NIGHT</div><h2>Sequence of events</h2><p>Review each event, then open a cited record to inspect its source.</p></div><span className="timeline-count">{reviewed.length} / {timeline.length} REVIEWED</span></div>{timeline.length?<div className="timeline-list">{timeline.map((e,i)=>{const isReviewed=reviewed.includes(i);const suspect=suspects.find(person=>person.suspectId===e.relatedSuspect);return <div className="timeline-entry" key={`${e.timestamp}-${i}`}><div className="timeline-axis"><span className={isReviewed?'current':''}/>{i<timeline.length-1&&<i/>}</div><article className={`timeline-event card ${isReviewed?'event-reviewed':''}`}><button className="event-review-button" onClick={()=>onReview(i)} aria-label={isReviewed?'Timeline event reviewed':'Mark timeline event reviewed'} aria-pressed={isReviewed} disabled={isReviewed}><div className="timeline-time"><Clock3 size={14}/>{e.timestamp}<span>{isReviewed?'REVIEWED':'MARK REVIEWED'}</span></div><p>{e.description}</p></button><div className="event-footer"><span className="linked-suspect"><UserRound size={13}/>{suspect?.name||'No suspect linked'}</span><div>{e.supportingEvidenceIds?.map(id=>{const found=evidence.find(x=>x.evidenceId===id);return found?<button key={id} className="evidence-ref" onClick={()=>setSelected(found)} aria-label={`Inspect ${id}, ${found.title}`}>{id}<ChevronRight size={12}/></button>:null})}</div></div></article></div>;})}</div>:<div className="empty-state">This case has no timeline events to review.</div>}</div>}
function FinalCaseReport({caseData,progress}){
 const result=progress?.result||{};
 const sequence=Array.isArray(result.sequence)?result.sequence:[];
 const innocent=Array.isArray(result.innocentExplanations)?result.innocentExplanations:[];
 const proof=Array.isArray(result.proofEvidenceIds)?result.proofEvidenceIds:[];
 const contradictions=Array.isArray(result.contradictions)?result.contradictions:[];
 return <div className="result-card card solved-result">
  <div className="result-seal success"><BadgeCheck size={27}/></div>
  <div className="section-kicker">COMPLETE SOLUTION REVEALED{caseData?.caseTitle?` / ${caseData.caseTitle.toUpperCase()}`:''}</div>
  <h2>{result.culpritName||result.culprit||'Solution Revealed'}</h2>
  <div className="case-solved-label">{progress?.accusation?.correct?'CASE SOLVED':'CASE CLOSED'}</div>
  <div className="solution-copy">
   {result.motive&&<p><b>Motive</b>{result.motive}</p>}
   {result.method&&<p><b>Method</b>{result.method}</p>}
   {sequence.length>0&&<p><b>Sequence of events</b>{sequence.join(' ')}</p>}
   {contradictions.length>0&&<p><b>Key contradictions</b>{contradictions.join(' ')}</p>}
   {innocent.length>0&&<p><b>Why the others were cleared</b>{innocent.join(' ')}</p>}
   {proof.length>0&&<p><b>Supporting proof evidence</b>{proof.join(', ')}</p>}
  </div>
  {progress?.score!=null&&<div className="score-display">FINAL SCORE <b>{progress.score}<small> / 100</small></b></div>}
 </div>;
}

function Accusation({caseData,suspects,evidence,progress,onAccuse,busy,onReveal}){const [suspectId,setSuspectId]=useState(''),[reasoning,setReasoning]=useState(''),[supports,setSupports]=useState([]),[confirm,setConfirm]=useState(false);const prior=progress.accusation;if(progress.revealed&&progress.result)return <FinalCaseReport caseData={caseData} progress={progress}/>;
 if(prior)return <div className="result-card card"><div className={`result-seal ${prior.correct?'success':'miss'}`}>{prior.correct?<BadgeCheck size={27}/>:<Search size={25}/>}</div><div className="section-kicker">FINAL ACCUSATION FILED</div><h2>{prior.result?.heading}</h2><p className="result-sub">{prior.correct?`Your accusation identified ${prior.result.culprit}.`:`You accused ${prior.result?.selectedSuspect}. The case remains open for review.`}</p><div className="score-display">INVESTIGATION SCORE <b>{progress.score}<small> / 100</small></b></div>{!prior.correct&&<div className="overlooked"><b>Evidence to review</b><div>{prior.result?.overlookedEvidence?.map(id=><span key={id}>{id}</span>)||'Review your evidence locker.'}</div><p>You can inspect the full solution below.</p></div>}{prior.correct&&<div className="overlooked"><b>Supporting evidence</b><div>{prior.result?.proofEvidenceIds?.map(id=><span key={id}>{id}</span>)}</div></div>}<button className="gold-button reveal-button" onClick={onReveal} disabled={busy}>REVEAL COMPLETE SOLUTION <ArrowRight size={15}/></button></div>;
 return <div className="accusation-layout"><div className="accusation-form card"><div className="section-kicker">THE MOMENT OF DECISION</div><h2>Who is responsible?</h2><p className="muted">Choose the person your evidence supports. The server will evaluate your accusation and reasoning.</p><div className="accuse-suspects">{suspects.map((s,i)=><button className={`accuse-choice ${suspectId===s.suspectId?'selected':''}`} key={s.suspectId} onClick={()=>setSuspectId(s.suspectId)}><div className={`person-avatar avatar-${i%4}`}>{s.avatar||s.name[0]}</div><span><b>{s.name}</b><small>{s.occupation}</small></span>{suspectId===s.suspectId&&<Check size={16}/>}</button>)}</div><label className="field-label">YOUR REASONING</label><textarea value={reasoning} onChange={e=>setReasoning(e.target.value)} placeholder="Explain how the evidence supports your accusation..."/><label className="field-label support-label">SUPPORTING EVIDENCE <small>Choose up to 3</small></label><div className="support-list">{evidence.map(ev=><button className={supports.includes(ev.evidenceId)?'chosen':''} key={ev.evidenceId} onClick={()=>setSupports(a=>a.includes(ev.evidenceId)?a.filter(x=>x!==ev.evidenceId):a.length<3?[...a,ev.evidenceId]:a)}><span className="check-box">{supports.includes(ev.evidenceId)&&<Check size={12}/>}</span><span>{ev.evidenceId}</span><b>{ev.title}</b></button>)}</div><button className="gold-button submit-accusation" disabled={!suspectId||busy} onClick={()=>setConfirm(true)}>SUBMIT FINAL ACCUSATION <Target size={16}/></button></div><aside className="scoring-card card"><div className="section-kicker">HOW YOUR CASE IS SCORED</div><h3>Build a case that holds.</h3>{[['Correct accusation','50'],['Supporting evidence','30'],['Reasoning','10'],['Investigation efficiency','10']].map(([l,n])=><div className="score-row" key={l}><span>{l}</span><b>{n}<small> pts</small></b></div>)}<div className="score-total"><span>TOTAL POSSIBLE</span><b>100</b></div><p>Scoring is calculated by the case server. Correct evidence references earn credit when they support the established solution.</p><div className="sealed-note"><ShieldAlert size={15}/> The culprit remains hidden until you submit.</div><div className="reveal-locked" aria-live="polite">Submit a final accusation before revealing the complete solution.</div></aside>{confirm&&<div className="modal-backdrop"><div className="confirm-modal card"><button className="modal-close" onClick={()=>setConfirm(false)}><X size={18}/></button><div className="result-seal"><Target size={24}/></div><div className="section-kicker">FINAL CHECK</div><h2>File this accusation?</h2><p>This will lock in your selected suspect and evidence for scoring.</p><div className="confirm-actions"><button className="secondary-button" onClick={()=>setConfirm(false)}>REVIEW EVIDENCE</button><button className="gold-button" onClick={()=>{setConfirm(false);onAccuse({suspectId,reasoning,supportingEvidence:supports});}} disabled={busy}>{busy?'SUBMITTINGâ€¦':'CONFIRM ACCUSATION'} <ArrowRight size={14}/></button></div></div></div>}</div>}

class AssistantErrorBoundary extends React.Component{
 constructor(props){super(props);this.state={hasError:false};}
 static getDerivedStateFromError(){return {hasError:true};}
 componentDidCatch(error){console.error('Detective assistant render error:',error?.message||error);}
 componentDidUpdate(prevProps){if(this.state.hasError&&prevProps.resetKey!==this.props.resetKey)this.setState({hasError:false});}
 render(){
  if(this.state.hasError){
   return <section className="assistant-fallback card" role="alert">
    <div className="section-kicker">DETECTIVE ASSISTANT UNAVAILABLE</div>
    <h2>The assistant encountered a display issue.</h2>
    <p>Your case file, notes, evidence, and other investigation tabs are unaffected. Reload the assistant panel to try again.</p>
    <button type="button" className="gold-button" onClick={()=>this.setState({hasError:false})}>RELOAD ASSISTANT</button>
   </section>;
  }
  return this.props.children;
 }
}

function Assistant({chat,question,setQuestion,submitQuestion,askQuestion,busy,error,onDismissError,evidence,setSelected}){
 const historyRef=useRef(null);
 const messages=Array.isArray(chat)?chat.filter(item=>item&&typeof item==='object'):[];
 const records=Array.isArray(evidence)?evidence:[];
 const suggestions=useMemo(()=>[
  'Which suspect alibis conflict with the timeline?',
  'What evidence should I compare next?',
  'Summarize the strongest verified facts so far.',
 ],[]);
 useEffect(()=>{
  if(historyRef.current)historyRef.current.scrollTop=historyRef.current.scrollHeight;
 },[messages.length,busy]);
 const inputValue=typeof question==='string'?question:'';
 const canSend=!busy&&inputValue.trim().length>=3;
 return <div className="assistant-layout">
  <section className="assistant-main card">
   <div className="assistant-heading">
    <div className="ai-icon"><Sparkles size={19}/></div>
    <div>
     <div className="section-kicker">EVIDENCE-GROUNDED ANALYST</div>
     <h2>Detective assistant</h2>
     <p>Ask questions about public evidence, timelines, and alibis.</p>
    </div>
    <span className="safe-pill"><i/> PUBLIC FACTS ONLY</span>
   </div>
   <div className="assistant-suggestions" aria-label="Suggested questions">
    {suggestions.map(prompt=><button type="button" key={prompt} disabled={busy} onClick={()=>askQuestion(prompt)}><span>{prompt}</span><ArrowRight size={12}/></button>)}
   </div>
   {error&&<div className="assistant-error" role="alert"><span>{error}</span><button type="button" aria-label="Dismiss error" onClick={onDismissError}><X size={14}/></button></div>}
   <div className="chat-history" ref={historyRef} aria-live="polite">
    {!messages.length&&!busy&&<div className="assistant-welcome">
     <Sparkles size={26}/>
     <h3>Ready to review the file.</h3>
     <p>Ask about suspect alibis, timeline gaps, or how specific evidence items connect. Every answer stays grounded in the public case record.</p>
    </div>}
    {messages.map((message,index)=>{
     const isUser=message.role==='user';
     const content=typeof message.content==='string'?message.content:'';
     const citations=!isUser&&Array.isArray(message.citedEvidence)?message.citedEvidence:[];
     return <div className={`chat-message ${isUser?'user':'assistant'}`} key={message.localId||message._id||`msg-${index}-${content.slice(0,8)}`}>
      <div className="chat-avatar">{isUser?'D':<Sparkles size={13}/>}</div>
      <div>
       <small>{isUser?'DETECTIVE':'DETECTIVE ASSISTANT'}</small>
       <p>{content}</p>
       {citations.length>0&&<div>{citations.map(id=>{
        const item=records.find(record=>record.evidenceId===id);
        return item?<button type="button" className="cited-chip" key={id} onClick={()=>setSelected(item)}>{id} · {item.title}<ChevronRight size={11}/></button>:null;
       })}</div>}
      </div>
     </div>;
    })}
    {busy&&<div className="thinking" role="status"><span/><span/><span/> Reviewing the public case file...</div>}
   </div>
   <form className="assistant-input" onSubmit={submitQuestion}>
    <input value={inputValue} maxLength={1000} onChange={e=>setQuestion(e.target.value)} placeholder="Ask about alibis, timelines, or evidence..." disabled={busy} aria-label="Ask the detective assistant"/>
    <button type="submit" disabled={!canSend} aria-label="Send question"><Send size={16}/></button>
   </form>
   <div className="assistant-disclaimer">AI responses are hypotheses grounded in public case materials and never disclose the hidden solution.</div>
  </section>
  <aside className="assistant-guard card">
   <div className="guard-icon"><ShieldAlert size={16}/></div>
   <div className="section-kicker">SPOILER PROTECTION</div>
   <h3>Sealed truth</h3>
   <p>The assistant only reads public suspects, evidence, and timeline records. The hidden solution stays sealed until you file a final accusation.</p>
   <div className="guard-rule"><Check size={13}/><span>Cites valid public evidence IDs</span></div>
   <div className="guard-rule"><Check size={13}/><span>Separates verified facts from theories</span></div>
   <div className="guard-rule"><Check size={13}/><span>Chat history stays with this session</span></div>
  </aside>
 </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
