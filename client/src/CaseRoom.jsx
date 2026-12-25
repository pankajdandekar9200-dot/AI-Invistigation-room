import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowRight, AudioLines, CheckCircle2, Clock3, Eye, FileText,
  Fingerprint, Image as ImageIcon, Link2, MapPin, MessageCircle, Mic2,
  NotebookPen, ShieldAlert, Sparkles, Star, Target, UserRound, Users, Video, X,
} from 'lucide-react';
import './case-room.css';

const TYPE_ICON = {
  chat: MessageCircle,
  image: ImageIcon,
  cctv: Video,
  witness: Mic2,
  document: FileText,
  call_log: AudioLines,
  location: MapPin,
  physical: Fingerprint,
  timeline: Clock3,
};

const TYPE_LABEL = {
  chat: 'Chat log',
  image: 'Image',
  cctv: 'CCTV',
  witness: 'Witness',
  document: 'Document',
  call_log: 'Call log',
  location: 'Location',
  physical: 'Physical',
  timeline: 'Timeline',
};

function formatTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function getSuspectInitials(suspect) {
  if (suspect?.avatar) return suspect.avatar;
  return String(suspect?.name || '?').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
}

function SuspectPortrait({ suspect, index }) {
  const [failed, setFailed] = useState(false);
  const src = suspect?.portraitUrl || suspect?.imageUrl || suspect?.photoUrl || null;
  useEffect(() => { setFailed(false); }, [src]);

  if (src && !failed) {
    return (
      <div className="cr-portrait">
        <img src={src} alt={suspect.name} loading="lazy" onError={() => setFailed(true)} />
      </div>
    );
  }
  return (
    <div className={`cr-portrait cr-portrait-fallback tone-${index % 4}`}>
      <span>{getSuspectInitials(suspect)}</span>
    </div>
  );
}

function ProgressRing({ percent, solved }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = 34;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  return (
    <div className={`cr-ring ${solved ? 'is-solved' : ''}`} aria-label={`Investigation progress ${clamped}%`}>
      <svg width="82" height="82" viewBox="0 0 82 82">
        <circle className="cr-ring-bg" cx="41" cy="41" r={r} />
        <circle
          className="cr-ring-fg"
          cx="41"
          cy="41"
          r={r}
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="cr-ring-label">
        <b>{clamped}<small>%</small></b>
      </div>
    </div>
  );
}

export default function CaseRoom({
  guided,
  caseData,
  suspects = [],
  evidence = [],
  timeline = [],
  setSection,
  setSelectedEvidence,
  progress = {},
}) {
  const [sceneOpen, setSceneOpen] = useState(false);
  const [sceneImgFailed, setSceneImgFailed] = useState(false);

  const sceneSrc = caseData?.crimeSceneImage || caseData?.imageUrl || null;
  useEffect(() => { setSceneImgFailed(false); }, [sceneSrc]);

  useEffect(() => {
    if (!sceneOpen) return undefined;
    const onKey = event => { if (event.key === 'Escape') setSceneOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sceneOpen]);

  const metrics = progress.progressMetrics;
  const examined = metrics?.evidenceReviewed ?? (progress.reviewedEvidence?.length || 0);
  const interviewed = metrics?.suspectsInterviewed ?? (progress.interviewedSuspects?.length || 0);
  const connected = metrics?.connectionCount ?? ((progress.boardConnections?.length || 0) + (progress.linkedEvidence?.length || 0));
  const reviewedTimeline = metrics?.timelineReviewed ?? (progress.reviewedTimeline?.length || 0);
  const percent = metrics?.percent ?? Math.round((
    (examined / Math.max(evidence.length, 1))
    + (interviewed / Math.max(suspects.length, 1))
    + (reviewedTimeline / Math.max(timeline.length, 1))
    + (connected > 0 ? 1 : 0)
    + (progress.accusation ? 1 : 0)
  ) / 5 * 100);

  const statusKey = metrics?.status || progress.status;
  const solved = statusKey === 'solved' || progress.accusation?.correct;
  const statusLabel = solved ? 'CASE SOLVED' : statusKey === 'accused' ? 'ACCUSED' : 'IN PROGRESS';

  const markedSet = useMemo(() => new Set(progress.markedEvidence || []), [progress.markedEvidence]);
  const reviewedSet = useMemo(() => new Set(progress.reviewedEvidence || []), [progress.reviewedEvidence]);
  const interviewedSet = useMemo(() => new Set(progress.interviewedSuspects || []), [progress.interviewedSuspects]);
  const reviewedTimelineSet = useMemo(() => new Set(progress.reviewedTimeline || []), [progress.reviewedTimeline]);
  const evidenceMap = useMemo(() => new Map(evidence.map(item => [item.evidenceId, item])), [evidence]);
  const suspectMap = useMemo(() => new Map(suspects.map(item => [item.suspectId, item])), [suspects]);

  // Valid hotspots only (never invent fake hotspots)
  const validHotspots = useMemo(() => {
    if (!sceneSrc || sceneImgFailed || !Array.isArray(caseData?.hotspots)) return [];
    return caseData.hotspots.filter(hs => (
      hs
      && Number.isFinite(hs.x)
      && Number.isFinite(hs.y)
      && hs.x >= 0 && hs.x <= 100
      && hs.y >= 0 && hs.y <= 100
      && evidenceMap.has(hs.evidenceId)
    ));
  }, [caseData?.hotspots, sceneSrc, sceneImgFailed, evidenceMap]);

  // Important / discovered clues (real evidence only)
  const featuredClues = useMemo(() => {
    const ordered = [];
    const seen = new Set();
    const push = item => {
      if (!item || seen.has(item.evidenceId)) return;
      seen.add(item.evidenceId);
      ordered.push(item);
    };
    for (const id of progress.markedEvidence || []) push(evidenceMap.get(id));
    for (const id of [...(progress.reviewedEvidence || [])].reverse()) push(evidenceMap.get(id));
    for (const item of evidence) push(item);
    return ordered.slice(0, 6);
  }, [evidence, evidenceMap, progress.markedEvidence, progress.reviewedEvidence]);

  // Chronologically sorted timeline preview
  const orderedTimeline = useMemo(() => {
    const indexed = timeline.map((event, index) => ({
      ...event,
      originalIndex: index,
      parsed: Date.parse(event.timestamp),
    }));
    indexed.sort((a, b) => {
      if (Number.isNaN(a.parsed) || Number.isNaN(b.parsed)) return a.originalIndex - b.originalIndex;
      return a.parsed - b.parsed;
    });
    return indexed;
  }, [timeline]);

  // Live investigation activity strictly from persisted progress (zero fabricated records)
  const activityFeed = useMemo(() => {
    const entries = [];
    const push = item => entries.push({ ...item, sortTime: item.timestamp ? (Date.parse(item.timestamp) || 0) : 0 });

    if (progress.accusation) {
      const suspect = suspectMap.get(progress.accusation.suspectId);
      push({
        id: 'accusation',
        icon: Target,
        tone: progress.accusation.correct ? 'success' : 'warn',
        title: progress.accusation.correct ? 'Case solved via accusation' : 'Final accusation filed',
        detail: suspect ? `Accused ${suspect.name}.` : 'Accusation recorded.',
        timestamp: progress.accusation.submittedAt || null,
        section: 'accusation',
      });
    }

    for (const conn of Array.isArray(progress.boardConnections) ? progress.boardConnections : []) {
      const from = evidenceMap.get(conn.fromId)?.title || suspectMap.get(conn.fromId)?.name || conn.fromId;
      const to = evidenceMap.get(conn.toId)?.title || suspectMap.get(conn.toId)?.name || conn.toId;
      push({
        id: `conn-${conn._id || `${conn.fromId}-${conn.toId}`}`,
        icon: Link2,
        tone: 'crimson',
        title: conn.updatedAt && conn.updatedAt !== conn.createdAt ? 'Updated clue connection' : 'Connected clues on board',
        detail: `${from} & ${to}`,
        timestamp: conn.updatedAt || conn.createdAt || null,
        section: 'connections',
      });
    }

    for (const link of Array.isArray(progress.linkedEvidence) ? progress.linkedEvidence : []) {
      if (!link?.evidenceId) continue;
      const evTitle = evidenceMap.get(link.evidenceId)?.title || link.evidenceId;
      const suspectName = link.suspectId ? (suspectMap.get(link.suspectId)?.name || link.suspectId) : null;
      push({
        id: `link-${link._id || `${link.evidenceId}-${link.suspectId || 'note'}`}`,
        icon: Star,
        tone: 'gold',
        title: suspectName ? 'Linked clue to suspect' : 'Saved evidence note',
        detail: suspectName ? `${evTitle} → ${suspectName}` : evTitle,
        timestamp: link.createdAt || null,
        section: 'connections',
      });
    }

    for (const suspectId of progress.interviewedSuspects || []) {
      const suspect = suspectMap.get(suspectId);
      const latestTurn = [...(progress.suspectConversations || [])]
        .reverse()
        .find(turn => turn.suspectId === suspectId);
      push({
        id: `interview-${suspectId}`,
        icon: Mic2,
        tone: 'steel',
        title: 'Interviewed suspect',
        detail: suspect ? suspect.name : suspectId,
        timestamp: latestTurn?.createdAt || null,
        section: 'suspects',
      });
    }

    const recentReviewed = [...(progress.reviewedEvidence || [])].reverse().slice(0, 3);
    for (const evId of recentReviewed) {
      const item = evidenceMap.get(evId);
      if (!item) continue;
      push({
        id: `review-${evId}`,
        icon: Eye,
        tone: 'neutral',
        title: 'Reviewed evidence',
        detail: `${evId} · ${item.title}`,
        timestamp: null,
        section: 'evidence',
      });
    }

    if (typeof progress.notes === 'string' && progress.notes.trim().length > 0) {
      push({
        id: 'notes-saved',
        icon: NotebookPen,
        tone: 'gold',
        title: 'Field notes updated',
        detail: `${progress.notes.trim().length} characters saved in notebook`,
        timestamp: null,
        section: 'connections',
      });
    }

    if (Array.isArray(progress.assistantConversation) && progress.assistantConversation.length > 0) {
      const latestMsg = progress.assistantConversation[progress.assistantConversation.length - 1];
      push({
        id: 'assistant-log',
        icon: Sparkles,
        tone: 'gold',
        title: 'Consulted detective assistant',
        detail: `${progress.assistantConversation.length} saved messages in session`,
        timestamp: latestMsg?.createdAt || null,
        section: 'assistant',
      });
    }

    entries.sort((a, b) => b.sortTime - a.sortTime);
    return entries.slice(0, 7);
  }, [progress, evidenceMap, suspectMap]);

  // Context-aware Next Best Action (strictly real state, never forces optional steps)
  let nextStep;
  const firstUninterviewed = suspects.find(person => !interviewedSet.has(person.suspectId));
  if (solved) {
    nextStep = { label: 'Review the final report', detail: 'Your accusation solved this case. Inspect the verified verdict and evidence.', section: 'accusation', cta: 'VIEW VERDICT' };
  } else if (statusKey === 'accused') {
    nextStep = { label: 'Review the case record', detail: 'Your accusation is filed. Revisit evidence and timeline records before revealing the solution.', section: 'evidence', cta: 'REVIEW RECORD' };
  } else if (examined < evidence.length) {
    const left = evidence.length - examined;
    nextStep = { label: 'Examine unreviewed evidence', detail: `${left} evidence ${left === 1 ? 'record remains' : 'records remain'} unreviewed in the locker.`, section: 'evidence', cta: 'OPEN LOCKER' };
  } else if (interviewed < suspects.length) {
    nextStep = {
      label: firstUninterviewed ? `Interview ${firstUninterviewed.name}` : 'Interview a person of interest',
      detail: `${suspects.length - interviewed} suspect ${suspects.length - interviewed === 1 ? 'account is' : 'accounts are'} waiting for your questions.`,
      section: 'suspects',
      cta: 'OPEN SUSPECTS',
    };
  } else if (reviewedTimeline < timeline.length) {
    const left = timeline.length - reviewedTimeline;
    nextStep = { label: 'Reconstruct the timeline', detail: `${left} timeline ${left === 1 ? 'event remains' : 'events remain'} unreviewed.`, section: 'timeline', cta: 'OPEN TIMELINE' };
  } else if (connected === 0) {
    nextStep = { label: 'Connect two case clues', detail: 'Link related evidence on your detective board to map out your theory.', section: 'connections', cta: 'OPEN BOARD' };
  } else {
    nextStep = { label: 'Review your theory & accuse', detail: 'All primary clues, suspects, and timeline events have been reviewed.', section: 'accusation', cta: 'PREPARE ACCUSATION' };
  }

  const statItems = [
    { key: 'evidence', icon: FileText, label: 'EVIDENCE EXAMINED', value: examined, total: evidence.length, ratio: examined / Math.max(evidence.length, 1), section: 'evidence' },
    { key: 'suspects', icon: Users, label: 'SUSPECTS INTERVIEWED', value: interviewed, total: suspects.length, ratio: interviewed / Math.max(suspects.length, 1), section: 'suspects' },
    { key: 'connections', icon: Link2, label: 'CLUES CONNECTED', value: connected, total: null, ratio: connected > 0 ? Math.min(1, connected / 4) : 0, section: 'connections' },
    { key: 'timeline', icon: Activity, label: 'TIMELINE REVIEWED', value: reviewedTimeline, total: timeline.length, ratio: reviewedTimeline / Math.max(timeline.length, 1), section: 'timeline' },
  ];

  return (
    <div className="cr-root">
      {/* 1. Investigation Status Command Header */}
      <section className="cr-brief">
        <div className="cr-brief-main">
          <div className="cr-kicker">
            <span className="cr-dot" />
            <span>COMMAND CENTER</span>
            <span>·</span>
            <span>{caseData?.category?.toUpperCase() || 'ACTIVE CASE'}</span>
          </div>
          <h2>{caseData?.caseTitle}</h2>
          <p>{caseData?.caseDescription}</p>
          <div className="cr-meta">
            <span><MapPin size={13} /> {caseData?.location || 'Location unspecified'}</span>
            <span><Clock3 size={13} /> {caseData?.incidentDate || 'Date unspecified'}</span>
            <span className={`cr-status ${solved ? 'is-solved' : ''}`}><i /> {statusLabel}</span>
          </div>
        </div>

        <div className="cr-brief-progress">
          <ProgressRing percent={percent} solved={solved} />
          <div className="cr-brief-progress-copy">
            <span className="cr-kicker">OVERALL PROGRESS</span>
            <p>{examined + interviewed + reviewedTimeline} reviewed · {connected} {connected === 1 ? 'link' : 'links'}</p>
            <button type="button" className="gold-button" onClick={() => setSection(solved ? 'accusation' : 'evidence')}>
              {solved ? 'REVIEW VERDICT' : 'CONTINUE CASE'} <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </section>

      <div className="cr-metrics" role="group" aria-label="Investigation progress metrics">
        {statItems.map(item => {
          const Icon = item.icon;
          const pct = Math.max(0, Math.min(100, Math.round(item.ratio * 100)));
          return (
            <button key={item.key} type="button" className="cr-metric" onClick={() => setSection(item.section)}>
              <div className="cr-metric-head">
                <span className="cr-metric-icon"><Icon size={15} /></span>
                <span className="cr-metric-label">{item.label}</span>
              </div>
              <div className="cr-metric-val">
                <b>{item.value}</b>
                {item.total !== null ? <small> / {item.total}</small> : <small> saved</small>}
              </div>
              <div className="cr-metric-bar" aria-hidden="true">
                <i style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* 6. Context-Aware Next Best Action */}
      {guided && (
        <section className="cr-next-action">
          <div className="cr-next-copy">
            <span className="cr-kicker">SUGGESTED NEXT STEP</span>
            <h3>{nextStep.label}</h3>
            <p>{nextStep.detail}</p>
          </div>
          <button type="button" className="gold-button" onClick={() => setSection(nextStep.section)}>
            {nextStep.cta} <ArrowRight size={13} />
          </button>
        </section>
      )}

      {/* Main Command Center Columns */}
      <div className="cr-grid">
        <div className="cr-main-col">
          {/* 2. Main Crime Scene Investigation Area */}
          <section className="cr-panel cr-scene-panel">
            <div className="cr-panel-head">
              <div>
                <span className="cr-kicker">PRIMARY LOCATION / DOSSIER</span>
                <h3>Crime scene overview</h3>
              </div>
              <button type="button" className="text-action" onClick={() => setSceneOpen(true)}>
                VIEW CRIME SCENE <ArrowRight size={12} />
              </button>
            </div>

            <div className="cr-scene-frame">
              {sceneSrc && !sceneImgFailed ? (
                <>
                  <img
                    src={sceneSrc}
                    alt={`Crime scene: ${caseData?.location || caseData?.caseTitle}`}
                    loading="lazy"
                    onError={() => setSceneImgFailed(true)}
                  />
                  {validHotspots.map(hs => {
                    const ev = evidenceMap.get(hs.evidenceId);
                    return (
                      <button
                        key={hs.evidenceId}
                        type="button"
                        className="cr-hotspot"
                        style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                        onClick={() => setSelectedEvidence(ev)}
                        aria-label={`Inspect ${ev.evidenceId}: ${ev.title}`}
                        title={`${ev.evidenceId} · ${ev.title}`}
                      >
                        <span>{ev.evidenceId}</span>
                      </button>
                    );
                  })}
                </>
              ) : (
                <div className="cr-scene-fallback">
                  <div className="cr-scene-grid-lines" aria-hidden="true" />
                  <div className="cr-scene-corners" aria-hidden="true"><i /><i /><i /><i /></div>
                  <div className="cr-scene-meta-top">
                    <span><MapPin size={12} /> {String(caseData?.location || 'UNSPECIFIED LOCATION').toUpperCase()}</span>
                    <span>{caseData?.incidentDate || 'NO DATE RECORDED'}</span>
                  </div>
                  <div className="cr-scene-center">
                    <Fingerprint size={34} />
                    <strong>{caseData?.caseTitle}</strong>
                    <p>{caseData?.investigationBackground || caseData?.caseDescription}</p>
                    <small>No scene photograph attached — showing case record summary.</small>
                  </div>
                </div>
              )}

              <div className="cr-scene-overlay">
                <div>
                  <span>{caseData?.category?.toUpperCase()} · {evidence.length} RECORDS</span>
                  <b>{caseData?.location || caseData?.caseTitle}</b>
                </div>
                <button type="button" className="cr-scene-btn" onClick={() => setSceneOpen(true)}>
                  <Eye size={13} /> View Crime Scene
                </button>
              </div>
            </div>

            {/* Key Discovered Clues Strip */}
            <div className="cr-clues-head">
              <span className="cr-kicker">
                {markedSet.size > 0 ? 'IMPORTANT & RECENT CLUES' : reviewedSet.size > 0 ? 'RECENTLY EXAMINED CLUES' : 'KEY CASE EVIDENCE'}
              </span>
              <div className="cr-clues-links">
                <button type="button" className="text-action" onClick={() => setSection('evidence')}>ALL {evidence.length} ITEMS</button>
                <span>·</span>
                <button type="button" className="text-action" onClick={() => setSection('connections')}>EVIDENCE BOARD</button>
              </div>
            </div>

            {featuredClues.length ? (
              <div className="cr-clue-grid">
                {featuredClues.map(ev => {
                  const Icon = TYPE_ICON[ev.type] || FileText;
                  const isReviewed = reviewedSet.has(ev.evidenceId);
                  const isMarked = markedSet.has(ev.evidenceId);
                  return (
                    <button key={ev.evidenceId} type="button" className={`cr-clue ${isReviewed ? 'is-reviewed' : ''}`} onClick={() => setSelectedEvidence(ev)}>
                      <div className="cr-clue-top">
                        <span className="cr-clue-id"><Icon size={12} /> {ev.evidenceId}</span>
                        {isMarked ? <Star size={11} className="cr-star" fill="currentColor" aria-label="Marked important" /> : (
                          <em>{isReviewed ? 'EXAMINED' : 'NEW'}</em>
                        )}
                      </div>
                      <b>{ev.title}</b>
                      <small>{TYPE_LABEL[ev.type] || ev.type} · {ev.timestamp || 'No timestamp'}</small>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="cr-empty-copy">No evidence records are attached to this case yet.</p>
            )}
          </section>

          {/* 3. Persons of Interest */}
          <section className="cr-panel cr-suspects-panel">
            <div className="cr-panel-head">
              <div>
                <span className="cr-kicker">PERSONS OF INTEREST</span>
                <h3>Suspects <small>({suspects.length})</small></h3>
              </div>
              <button type="button" className="text-action" onClick={() => setSection('suspects')}>
                ALL PROFILES <ArrowRight size={12} />
              </button>
            </div>

            {suspects.length ? (
              <div className="cr-suspect-grid">
                {suspects.map((suspect, index) => {
                  const isInterviewed = interviewedSet.has(suspect.suspectId);
                  return (
                    <article key={suspect.suspectId} className={`cr-suspect-card ${isInterviewed ? 'is-interviewed' : ''}`}>
                      <div className="cr-suspect-head">
                        <SuspectPortrait suspect={suspect} index={index} />
                        <div className="cr-suspect-info">
                          <b>{suspect.name}</b>
                          <span>{suspect.occupation || 'Role unspecified'}</span>
                          <div className="cr-suspect-badges">
                            <em className={`risk risk-${suspect.suspicionLevel}`}>{suspect.suspicionLevel}</em>
                            <em className={`cr-interview-pill ${isInterviewed ? 'is-done' : ''}`}>
                              {isInterviewed ? <><CheckCircle2 size={10} /> INTERVIEWED</> : 'PENDING'}
                            </em>
                          </div>
                        </div>
                      </div>
                      {(suspect.relationship || suspect.alibi) && (
                        <p className="cr-suspect-copy">{suspect.alibi ? `Alibi: ${suspect.alibi}` : suspect.relationship}</p>
                      )}
                      <button type="button" className="cr-suspect-cta" onClick={() => setSection('suspects')}>
                        Open Suspect Profile <ArrowRight size={12} />
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="cr-empty-copy">No suspects are listed for this case.</p>
            )}
          </section>
        </div>

        <aside className="cr-side-col">
          {/* 4. Investigation Chronology */}
          <section className="cr-panel cr-timeline-panel">
            <div className="cr-panel-head">
              <div>
                <span className="cr-kicker">CHRONOLOGY</span>
                <h3>Key events</h3>
              </div>
              <button type="button" className="text-action" onClick={() => setSection('timeline')}>
                VIEW FULL TIMELINE <ArrowRight size={12} />
              </button>
            </div>

            {orderedTimeline.length ? (
              <div className="cr-timeline-list">
                {orderedTimeline.slice(0, 5).map(event => {
                  const isReviewed = reviewedTimelineSet.has(event.originalIndex);
                  return (
                    <div key={`${event.timestamp}-${event.originalIndex}`} className={`cr-event ${isReviewed ? 'is-reviewed' : ''}`}>
                      <span className="cr-event-node" aria-hidden="true" />
                      <div className="cr-event-body">
                        <small>{event.timestamp || 'Time unspecified'}</small>
                        <p>{event.description}</p>
                        {event.supportingEvidenceIds?.length > 0 && (
                          <div className="cr-event-refs">
                            {event.supportingEvidenceIds.map(id => {
                              const ev = evidenceMap.get(id);
                              return ev ? (
                                <button key={id} type="button" onClick={() => setSelectedEvidence(ev)}>
                                  {id}
                                </button>
                              ) : null;
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="cr-empty-copy">No timeline events are recorded for this case.</p>
            )}
          </section>

          {/* 5. Live Investigation Activity */}
          <section className="cr-panel cr-activity-panel">
            <div className="cr-panel-head">
              <div>
                <span className="cr-kicker">SESSION LOG</span>
                <h3>Investigation activity</h3>
              </div>
            </div>

            {activityFeed.length ? (
              <div className="cr-activity-list">
                {activityFeed.map(entry => {
                  const Icon = entry.icon;
                  return (
                    <button key={entry.id} type="button" className={`cr-activity-row tone-${entry.tone}`} onClick={() => setSection(entry.section)}>
                      <span className="cr-activity-icon"><Icon size={13} /></span>
                      <div>
                        <b>{entry.title}</b>
                        <p>{entry.detail}</p>
                        {entry.timestamp && <small>{formatTime(entry.timestamp)}</small>}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="cr-activity-empty">
                <Clock3 size={18} />
                <p>No investigation activity recorded yet. Examine evidence, interview a suspect, or connect clues to start your log.</p>
              </div>
            )}
          </section>

          {/* Analyst Shortcut */}
          <button type="button" className="cr-analyst-cta" onClick={() => setSection('assistant')}>
            <Sparkles size={18} />
            <span>
              <b>Ask Detective Assistant</b>
              <small>Grounded in public evidence only</small>
            </span>
            <ArrowRight size={15} />
          </button>
        </aside>
      </div>

      {/* Crime Scene Inspection Modal */}
      {sceneOpen && (
        <div className="cr-modal-backdrop" onClick={() => setSceneOpen(false)}>
          <div className="cr-modal card" role="dialog" aria-modal="true" aria-labelledby="cr-scene-title" onClick={e => e.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Close crime scene view" onClick={() => setSceneOpen(false)}>
              <X size={16} />
            </button>
            <span className="cr-kicker">CRIME SCENE DOSSIER / {caseData?.category?.toUpperCase()}</span>
            <h2 id="cr-scene-title">{caseData?.location || caseData?.caseTitle}</h2>
            {sceneSrc && !sceneImgFailed ? (
              <div className="cr-modal-image">
                <img src={sceneSrc} alt={caseData?.location || caseData?.caseTitle} />
              </div>
            ) : (
              <div className="cr-modal-notice">
                <ShieldAlert size={14} />
                <span>No crime scene photograph is attached to this case file. Showing public location notes and background below.</span>
              </div>
            )}
            <div className="cr-modal-meta">
              <span><b>CASE:</b> {caseData?.caseTitle}</span>
              <span><b>DATE:</b> {caseData?.incidentDate || 'Not recorded'}</span>
              <span><b>LOCATION:</b> {caseData?.location || 'Not recorded'}</span>
            </div>
            <p className="cr-modal-copy">{caseData?.caseDescription}</p>
            {caseData?.investigationBackground && (
              <div className="cr-modal-bg">
                <span className="cr-kicker">INVESTIGATION BACKGROUND</span>
                <p>{caseData.investigationBackground}</p>
              </div>
            )}
            {featuredClues.length > 0 && (
              <div className="cr-modal-clues">
                <span className="cr-kicker">RELATED PUBLIC EVIDENCE</span>
                <div>
                  {featuredClues.slice(0, 4).map(ev => (
                    <button key={ev.evidenceId} type="button" onClick={() => { setSceneOpen(false); setSelectedEvidence(ev); }}>
                      <b>{ev.evidenceId}</b> {ev.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="cr-modal-actions">
              <button type="button" className="cr-ghost-btn" onClick={() => setSceneOpen(false)}>Close</button>
              <button type="button" className="gold-button" onClick={() => { setSceneOpen(false); setSection('connections'); }}>
                OPEN EVIDENCE BOARD <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
