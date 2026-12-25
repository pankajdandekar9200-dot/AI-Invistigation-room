import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AudioLines, Check, Clock3, Edit3, Eye, FileText, Fingerprint,
  GripHorizontal, Image as ImageIcon, Link2, MapPin, MessageCircle, Mic2,
  RotateCcw, ShieldAlert, Star, Trash2, Unlink2, UserRound, Video, X,
} from 'lucide-react';
import './evidence-board.css';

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
  suspect: UserRound,
};

const TYPE_LABEL = {
  chat: 'Chat log',
  image: 'Image record',
  cctv: 'CCTV record',
  witness: 'Witness statement',
  document: 'Document',
  call_log: 'Call log',
  location: 'Location record',
  physical: 'Physical clue',
  timeline: 'Timeline record',
  suspect: 'Person of interest',
};

const pairKey = (a, b) => [String(a || '').trim(), String(b || '').trim()].sort().join('|');

function formatStamp(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function contentPreview(item) {
  if (item.nodeKind === 'suspect') return item.profile || item.alibi || item.relationship || '';
  if (typeof item.content === 'string') return item.content;
  if (item.content == null) return '';
  try { return JSON.stringify(item.content, null, 2); } catch { return String(item.content); }
}

const WALL_ROTATIONS = [-2.2, 1.6, -1.3, 2.4, -0.8, 1.9, -2.5, 1.1, -1.6, 2.1, -1.0, 1.4];
const WALL_Y_STAGGER = [0, 34, -8, 42, 18, -6, 30, 10, 38, 4, 26, 14];
const WALL_X_STAGGER = [0, 1.2, -0.8, 0.9, -0.5, 1.1, -1.0, 0.6, 0.8, -0.6, 1.0, -0.4];

function materialClass(item) {
  if (item.nodeKind === 'suspect') return 'mat-suspect';
  if (item.type === 'document') return 'mat-document';
  if (item.type === 'cctv') return 'mat-cctv';
  if (item.type === 'chat') return 'mat-chat';
  if (item.type === 'witness') return 'mat-witness';
  if (item.type === 'image' || item.type === 'physical') return 'mat-polaroid';
  return 'mat-slip';
}

function hasTape(item) {
  return item.type === 'cctv' || item.type === 'chat' || item.type === 'location' || item.type === 'call_log' || item.type === 'timeline';
}

function CardThumbnail({ item, large = false }) {
  const [imgFailed, setImgFailed] = useState(false);
  const Icon = TYPE_ICON[item.type] || FileText;
  const src = item.imageUrl || item.thumbnailUrl || item.mediaUrl || null;
  useEffect(() => { setImgFailed(false); }, [src]);

  if (src && !imgFailed) {
    return (
      <div className={`eb-thumb eb-thumb-${item.type || 'document'} ${large ? 'is-large' : ''}`}>
        <img src={src} alt={item.title} loading="lazy" onError={() => setImgFailed(true)} />
        <span className="eb-thumb-id">{item.nodeId}</span>
      </div>
    );
  }

  return (
    <div className={`eb-thumb eb-thumb-fallback eb-thumb-${item.type || 'document'} ${large ? 'is-large' : ''}`}>
      <div className="eb-thumb-meta">
        <span>{item.nodeId}</span>
        <span>{item.type === 'cctv' ? 'CAM · REC' : (TYPE_LABEL[item.type] || item.type)}</span>
      </div>
      <div className="eb-thumb-center">
        {item.nodeKind === 'suspect'
          ? <span className="eb-suspect-monogram">{item.avatar || String(item.title || '?').split(' ').map(part => part[0]).join('').slice(0, 2)}</span>
          : <Icon size={large ? 26 : 19} />}
      </div>
      {item.type === 'cctv' && <small className="eb-thumb-note">{large ? 'Simulated camera record' : 'SIMULATED STILL'}</small>}
      {large && item.type === 'image' && <small className="eb-thumb-note">No image attachment supplied</small>}
      {!large && item.type === 'document' && <div className="eb-doc-lines" aria-hidden="true"><i /><i /><i /></div>}
    </div>
  );
}

function computeStringCurve(start, end, variant = 0) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);
  // Subtle natural gravity sag + slight separation offset when multiple strings cross
  const baseSag = Math.min(72, Math.max(16, dist * 0.14));
  const spread = ((variant % 3) - 1) * 10;
  const sag = baseSag + spread;
  const c1 = { x: start.x + dx * 0.3, y: start.y + dy * 0.3 + sag };
  const c2 = { x: start.x + dx * 0.7, y: start.y + dy * 0.7 + sag };
  const midX = 0.125 * start.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * end.x;
  const midY = 0.125 * start.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * end.y;
  return {
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
    shadowPath: `M ${start.x + 1} ${start.y + 5} C ${c1.x + 1} ${c1.y + 7}, ${c2.x + 1} ${c2.y + 7}, ${end.x + 1} ${end.y + 5}`,
    start,
    end,
    mid: { x: midX, y: midY },
  };
}

export default function EvidenceBoard({
  caseData,
  evidence = [],
  suspects = [],
  timeline = [],
  links = [],
  boardConnections = [],
  marked = [],
  reviewedEvidence = [],
  onConnect,
  onEdit,
  onRemove,
  onRemoveLink,
  notes,
  saveNotes,
  notesSaveState,
  onInspect,
  onMarkReviewed,
}) {
  const canvasRef = useRef(null);
  const cardRefs = useRef(new Map());
  const pinRefs = useRef(new Map());
  const dragRef = useRef(null);
  const savingRef = useRef(false);
  const rafRef = useRef(0);

  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [pendingPair, setPendingPair] = useState(null);
  const [reasoning, setReasoning] = useState('');
  const [editorError, setEditorError] = useState('');
  const [saving, setSaving] = useState(false);

  const [notice, setNotice] = useState(null);
  const [inspectedItemId, setInspectedItemId] = useState(null);
  const [activeConnectionId, setActiveConnectionId] = useState(null);
  const [hoveredConnectionId, setHoveredConnectionId] = useState(null);
  const [inspectorTab, setInspectorTab] = useState('details');

  const [editingId, setEditingId] = useState(null);
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const [positions, setPositions] = useState({});
  const [canvasSize, setCanvasSize] = useState({ width: 960, height: 640 });
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 768 : false));
  const [linePaths, setLinePaths] = useState([]);

  const items = useMemo(() => {
    const evItems = (Array.isArray(evidence) ? evidence : []).map(item => ({
      ...item,
      nodeId: item.evidenceId,
      nodeKind: 'evidence',
    }));
    const suspectItems = (Array.isArray(suspects) ? suspects : []).map(item => ({
      ...item,
      nodeId: item.suspectId,
      nodeKind: 'suspect',
      title: item.name,
      type: 'suspect',
      description: item.occupation || item.relationship || '',
    }));
    return [...evItems, ...suspectItems];
  }, [evidence, suspects]);

  const itemMap = useMemo(() => new Map(items.map(item => [item.nodeId, item])), [items]);
  const suspectMap = useMemo(() => new Map((suspects || []).map(person => [person.suspectId, person])), [suspects]);
  const markedSet = useMemo(() => new Set(marked || []), [marked]);
  const reviewedSet = useMemo(() => new Set(reviewedEvidence || []), [reviewedEvidence]);

  // Unified, deduplicated connections (boardConnections take precedence over legacy linkedEvidence)
  const connections = useMemo(() => {
    const list = [];
    const seen = new Set();
    for (const conn of Array.isArray(boardConnections) ? boardConnections : []) {
      const fromId = String(conn.fromId || '').trim();
      const toId = String(conn.toId || '').trim();
      if (!fromId || !toId || fromId === toId) continue;
      const key = pairKey(fromId, toId);
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: String(conn._id || `board-${key}`),
        rawId: conn._id,
        fromId,
        toId,
        note: conn.note || '',
        createdAt: conn.createdAt || null,
        updatedAt: conn.updatedAt || null,
        legacy: false,
        pairKey: key,
      });
    }
    for (let idx = 0; idx < (Array.isArray(links) ? links.length : 0); idx++) {
      const link = links[idx];
      if (!link?.evidenceId || !link?.suspectId) continue;
      const fromId = String(link.evidenceId).trim();
      const toId = String(link.suspectId).trim();
      if (!fromId || !toId || fromId === toId) continue;
      const key = pairKey(fromId, toId);
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: `legacy-${link._id || idx}-${key}`,
        rawId: link._id,
        fromId,
        toId,
        note: link.note || '',
        createdAt: link.createdAt || null,
        updatedAt: null,
        legacy: true,
        pairKey: key,
      });
    }
    return list;
  }, [boardConnections, links]);

  const connectionCountByNode = useMemo(() => {
    const counts = new Map();
    for (const conn of connections) {
      counts.set(conn.fromId, (counts.get(conn.fromId) || 0) + 1);
      counts.set(conn.toId, (counts.get(conn.toId) || 0) + 1);
    }
    return counts;
  }, [connections]);

  const timelineByNode = useMemo(() => {
    const map = new Map();
    for (const event of Array.isArray(timeline) ? timeline : []) {
      for (const evId of event.supportingEvidenceIds || []) {
        if (!map.has(evId)) map.set(evId, []);
        map.get(evId).push(event);
      }
      if (event.relatedSuspect) {
        if (!map.has(event.relatedSuspect)) map.set(event.relatedSuspect, []);
        map.get(event.relatedSuspect).push(event);
      }
    }
    return map;
  }, [timeline]);

  const filteredItems = useMemo(() => {
    if (filter === 'evidence') return items.filter(item => item.nodeKind === 'evidence');
    if (filter === 'suspects') return items.filter(item => item.nodeKind === 'suspect');
    if (filter === 'connected') return items.filter(item => (connectionCountByNode.get(item.nodeId) || 0) > 0);
    if (filter === 'unreviewed') return items.filter(item => item.nodeKind === 'evidence' && !reviewedSet.has(item.nodeId));
    return items;
  }, [items, filter, connectionCountByNode, reviewedSet]);

  const visibleIds = useMemo(() => new Set(filteredItems.map(item => item.nodeId)), [filteredItems]);
  const visibleConnections = useMemo(
    () => connections.filter(conn => visibleIds.has(conn.fromId) && visibleIds.has(conn.toId)),
    [connections, visibleIds],
  );

  const activeConnection = useMemo(
    () => connections.find(conn => conn.id === activeConnectionId) || null,
    [connections, activeConnectionId],
  );
  const inspectedItem = inspectedItemId ? itemMap.get(inspectedItemId) || null : null;
  const selectedItem = selectedId ? itemMap.get(selectedId) || null : null;

  // Reset board UI state if the active case changes
  useEffect(() => {
    setSelectedId(null);
    setPendingPair(null);
    setReasoning('');
    setEditorError('');
    setNotice(null);
    setInspectedItemId(null);
    setActiveConnectionId(null);
    setEditingId(null);
    setConfirmDelete(null);
    setPositions({});
  }, [caseData?.id]);

  // Keep inspected / active references valid after deletions
  useEffect(() => {
    if (activeConnectionId && !connections.some(conn => conn.id === activeConnectionId)) {
      setActiveConnectionId(null);
    }
  }, [connections, activeConnectionId]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keyboard Escape handler for clean UX
  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== 'Escape') return;
      if (confirmDelete && !deleting) {
        setConfirmDelete(null);
        setDeleteError('');
      } else if (pendingPair && !saving) {
        setPendingPair(null);
        setEditorError('');
      } else if (editingId && !saving) {
        setEditingId(null);
        setEditError('');
      } else if (selectedId) {
        setSelectedId(null);
        setNotice(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDelete, deleting, pendingPair, saving, editingId, selectedId]);

  // Staggered natural detective wall layout (no rigid dashboard grid; no permanent pixel storage)
  const columns = canvasSize.width >= 940 ? 4 : canvasSize.width >= 660 ? 3 : 2;
  const colWidth = 100 / columns;
  const rowGap = 278;
  const defaultPosition = useCallback((index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const padX = 3.2;
    const xJitter = WALL_X_STAGGER[index % WALL_X_STAGGER.length];
    const yJitter = WALL_Y_STAGGER[index % WALL_Y_STAGGER.length];
    return {
      x: Math.max(1.8, Math.min(97 - Math.max(17, colWidth - 6.8), padX + col * colWidth + xJitter)),
      y: Math.max(36, 48 + row * rowGap + yJitter),
    };
  }, [columns, colWidth]);

  const cardWidthPct = Math.max(16.5, Math.min(41, colWidth - 6.8));
  const computedHeight = useMemo(() => {
    if (!filteredItems.length) return 320;
    const rows = Math.ceil(filteredItems.length / columns);
    let maxY = 64 + rows * rowGap + 56;
    for (const item of filteredItems) {
      const pos = positions[item.nodeId];
      if (pos) maxY = Math.max(maxY, pos.y + 275);
    }
    return Math.max(580, maxY);
  }, [filteredItems, columns, positions]);

  const measureLines = useCallback(() => {
    if (isMobile || !canvasRef.current) {
      setLinePaths([]);
      return;
    }
    const containerRect = canvasRef.current.getBoundingClientRect();
    setCanvasSize(prev => (
      Math.abs(prev.width - containerRect.width) < 1 && Math.abs(prev.height - containerRect.height) < 1
        ? prev
        : { width: containerRect.width, height: containerRect.height }
    ));

    const getPinPoint = (nodeId) => {
      const pinEl = pinRefs.current.get(nodeId);
      if (pinEl) {
        const pr = pinEl.getBoundingClientRect();
        return {
          x: pr.left - containerRect.left + pr.width / 2,
          y: pr.top - containerRect.top + pr.height / 2,
        };
      }
      const el = cardRefs.current.get(nodeId);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left - containerRect.left + r.width / 2,
        y: r.top - containerRect.top + 8,
      };
    };

    const next = [];
    for (let idx = 0; idx < visibleConnections.length; idx++) {
      const conn = visibleConnections[idx];
      const start = getPinPoint(conn.fromId);
      const end = getPinPoint(conn.toId);
      if (!start || !end) continue;
      const geom = computeStringCurve(start, end, idx);
      next.push({ ...conn, ...geom });
    }
    setLinePaths(next);
  }, [isMobile, visibleConnections]);

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      measureLines();
    });
  }, [measureLines]);

  useLayoutEffect(() => {
    scheduleMeasure();
  }, [scheduleMeasure, filteredItems, positions, inspectorTab, activeConnectionId, isMobile, computedHeight]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || isMobile) return undefined;
    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(el);
    window.addEventListener('resize', scheduleMeasure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isMobile, scheduleMeasure]);

  // Smooth local drag-and-drop on desktop
  const handlePointerMove = useCallback(event => {
    const drag = dragRef.current;
    if (!drag || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dxPct = ((event.clientX - drag.startX) / Math.max(rect.width, 1)) * 100;
    const dy = event.clientY - drag.startY;
    const x = Math.max(1, Math.min(99 - cardWidthPct, drag.origX + dxPct));
    const y = Math.max(12, Math.min(computedHeight + 240, drag.origY + dy));
    setPositions(prev => ({ ...prev, [drag.id]: { x, y } }));
    scheduleMeasure();
  }, [cardWidthPct, computedHeight, scheduleMeasure]);

  const stopDrag = useCallback(() => {
    dragRef.current = null;
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', stopDrag);
    scheduleMeasure();
  }, [handlePointerMove, scheduleMeasure]);

  const startDrag = (event, item, index) => {
    if (isMobile || event.pointerType === 'touch' || event.button !== 0) return;
    event.preventDefault();
    const current = positions[item.nodeId] || defaultPosition(index);
    dragRef.current = {
      id: item.nodeId,
      startX: event.clientX,
      startY: event.clientY,
      origX: current.x,
      origY: current.y,
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopDrag, { once: true });
  };

  useEffect(() => () => {
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', stopDrag);
  }, [handlePointerMove, stopDrag]);

  const openItemDetails = useCallback(item => {
    setActiveConnectionId(null);
    setInspectedItemId(item.nodeId);
    setInspectorTab('details');
    if (item.nodeKind === 'evidence' && onMarkReviewed && !reviewedSet.has(item.nodeId)) {
      onMarkReviewed(item);
    }
  }, [onMarkReviewed, reviewedSet]);

  const openConnectionDetails = useCallback(conn => {
    setInspectedItemId(null);
    setActiveConnectionId(conn.id);
    setEditingId(null);
    setEditError('');
    setInspectorTab('details');
    setNotice(null);
  }, []);

  const handleSelectForConnect = useCallback(item => {
    if (!item?.nodeId) return;
    if (!selectedId) {
      setSelectedId(item.nodeId);
      setNotice({
        tone: 'info',
        text: `Selected ${item.nodeId} (${item.title}). Now select another item to connect.`,
      });
      return;
    }
    if (selectedId === item.nodeId) {
      setNotice({
        tone: 'warn',
        text: 'You cannot connect an item to itself. Choose a different clue to connect.',
      });
      return;
    }
    const key = pairKey(selectedId, item.nodeId);
    const existing = connections.find(conn => conn.pairKey === key);
    if (existing) {
      setSelectedId(null);
      openConnectionDetails(existing);
      setNotice({
        tone: 'warn',
        text: 'That relationship is already saved for this case. You can inspect or edit its reasoning in Details.',
      });
      return;
    }
    const first = itemMap.get(selectedId);
    if (!first) {
      setSelectedId(item.nodeId);
      return;
    }
    setPendingPair({ from: first, to: item });
    setReasoning('');
    setEditorError('');
    setNotice(null);
  }, [selectedId, connections, itemMap, openConnectionDetails]);

  const handleSaveConnection = async event => {
    event?.preventDefault?.();
    if (!pendingPair || savingRef.current) return;
    const trimmed = reasoning.trim();
    if (trimmed.length < 3) {
      setEditorError('Explain why you think these two clues are connected (at least 3 characters).');
      return;
    }
    if (trimmed.length > 1000) {
      setEditorError('Please keep your reasoning under 1,000 characters.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setEditorError('');
    try {
      const result = await onConnect(pendingPair.from.nodeId, pendingPair.to.nodeId, trimmed);
      const ok = typeof result === 'object' ? result?.ok : Boolean(result);
      if (ok) {
        setPendingPair(null);
        setSelectedId(null);
        setReasoning('');
        setNotice({
          tone: 'success',
          text: `Connected ${pendingPair.from.nodeId} and ${pendingPair.to.nodeId}. Click the line or open Connections to inspect it.`,
        });
      } else {
        setEditorError(result?.error || 'Could not save this connection. Please review your reasoning and retry.');
      }
    } catch (err) {
      setEditorError(err?.message || 'Could not save this connection. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleSaveEdit = async conn => {
    if (!conn?.rawId || savingRef.current) return;
    const trimmed = editNote.trim();
    if (trimmed.length < 3) {
      setEditError('Reasoning must be at least 3 characters.');
      return;
    }
    if (trimmed.length > 1000) {
      setEditError('Please keep your reasoning under 1,000 characters.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setEditError('');
    try {
      const result = await onEdit(conn.rawId, trimmed);
      const ok = typeof result === 'object' ? result?.ok : Boolean(result);
      if (ok) {
        setEditingId(null);
        setEditNote('');
      } else {
        setEditError(result?.error || 'Could not update connection reasoning.');
      }
    } catch (err) {
      setEditError(err?.message || 'Could not update connection reasoning.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const result = confirmDelete.legacy
        ? await onRemoveLink(confirmDelete.rawId)
        : await onRemove(confirmDelete.rawId);
      const ok = typeof result === 'object' ? result?.ok : Boolean(result);
      if (ok) {
        if (activeConnectionId === confirmDelete.id) setActiveConnectionId(null);
        if (editingId === confirmDelete.rawId) setEditingId(null);
        setConfirmDelete(null);
      } else {
        setDeleteError(result?.error || 'Could not remove this connection. Please try again.');
      }
    } catch (err) {
      setDeleteError(err?.message || 'Could not remove this connection. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const highlightedNodes = useMemo(() => {
    const set = new Set();
    if (activeConnection) {
      set.add(activeConnection.fromId);
      set.add(activeConnection.toId);
    }
    if (hoveredConnectionId) {
      const hov = connections.find(conn => conn.id === hoveredConnectionId);
      if (hov) {
        set.add(hov.fromId);
        set.add(hov.toId);
      }
    }
    return set;
  }, [activeConnection, hoveredConnectionId, connections]);

  const statusText = selectedItem
    ? `Selected: ${selectedItem.nodeId} — ${selectedItem.title}. Now select another evidence item.`
    : connections.length === 0
      ? 'Start connecting clues. Select two evidence items and explain what you think links them.'
      : `${connections.length} saved ${connections.length === 1 ? 'theory' : 'theories'}. Select two clues to connect, or click a line to inspect its reasoning.`;

  const hasCustomPositions = Object.keys(positions).length > 0;
  const inspectedConnections = inspectedItem
    ? connections.filter(conn => conn.fromId === inspectedItem.nodeId || conn.toId === inspectedItem.nodeId)
    : [];
  const inspectedTimeline = inspectedItem ? (timelineByNode.get(inspectedItem.nodeId) || []) : [];

  return (
    <div className="eb-shell">
      <div className="eb-main card">
        {/* A. Board Header */}
        <header className="eb-header">
          <div className="eb-header-top">
            <div>
              <div className="section-kicker">INVESTIGATION BOARD / {caseData?.caseTitle || 'ACTIVE CASE'}</div>
              <h2>Connect your theories</h2>
            </div>
            <div className="eb-metrics" aria-label="Board summary">
              <span><b>{evidence.length}</b> EVIDENCE</span>
              <span><b>{suspects.length}</b> SUSPECTS</span>
              <span className="is-accent"><b>{connections.length}</b> {connections.length === 1 ? 'CONNECTION' : 'CONNECTIONS'}</span>
            </div>
          </div>

          <div className={`eb-guidance ${selectedItem ? 'is-selecting' : ''}`} role="status" aria-live="polite">
            <Link2 size={14} />
            <span>{statusText}</span>
            {selectedItem && (
              <button
                type="button"
                className="eb-inline-btn"
                onClick={() => { setSelectedId(null); setNotice(null); }}
              >
                <X size={13} /> Cancel selection
              </button>
            )}
          </div>

          {notice && (
            <div className={`eb-notice is-${notice.tone}`} role={notice.tone === 'warn' ? 'alert' : 'status'}>
              <span>{notice.text}</span>
              <button type="button" aria-label="Dismiss notice" onClick={() => setNotice(null)}><X size={13} /></button>
            </div>
          )}

          <div className="eb-controls">
            <div className="eb-filters" role="group" aria-label="Filter board items">
              {[
                ['all', `All (${items.length})`],
                ['evidence', `Evidence (${evidence.length})`],
                ['suspects', `Suspects (${suspects.length})`],
                ['connected', `Connected (${items.filter(i => (connectionCountByNode.get(i.nodeId) || 0) > 0).length})`],
                ['unreviewed', `Unreviewed (${evidence.filter(e => !reviewedSet.has(e.evidenceId)).length})`],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={filter === key ? 'active' : ''}
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="eb-control-actions">
              <div className="eb-legend" aria-hidden="true">
                <span><i className="is-theory" /> Red string theory</span>
                <span><i className="is-legacy" /> Legacy link</span>
              </div>
              {!isMobile && hasCustomPositions && (
                <button type="button" className="eb-ghost-btn" onClick={() => setPositions({})}>
                  <RotateCcw size={12} /> Reset layout
                </button>
              )}
            </div>
          </div>
        </header>

        {/* B. Main Investigation Canvas */}
        <div
          ref={canvasRef}
          className={`eb-canvas ${isMobile ? 'is-mobile' : ''}`}
          style={isMobile ? undefined : { height: `${computedHeight}px` }}
        >
          {!isMobile && (
            <svg
              className="eb-lines"
              width={canvasSize.width}
              height={computedHeight}
              viewBox={`0 0 ${canvasSize.width} ${computedHeight}`}
              aria-label="Saved evidence connections"
            >
              {linePaths.map(line => {
                const isSelected = line.id === activeConnectionId;
                const isHovered = line.id === hoveredConnectionId;
                const showLabel = isSelected || isHovered || linePaths.length <= 6;
                const excerpt = line.note ? `${line.note.slice(0, 26)}${line.note.length > 26 ? '…' : ''}` : `${line.fromId} — ${line.toId}`;
                return (
                  <g
                    key={line.id}
                    className={`eb-line-group ${line.legacy ? 'is-legacy' : ''} ${isSelected ? 'is-selected' : ''} ${isHovered ? 'is-hovered' : ''}`}
                  >
                    <path className="eb-line-shadow" d={line.shadowPath} />
                    <path className="eb-line-path" d={line.path} />
                    <path className="eb-line-fiber" d={line.path} />
                    <path
                      className="eb-line-hit"
                      d={line.path}
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect connection between ${line.fromId} and ${line.toId}: ${line.note || 'No reasoning recorded'}`}
                      onMouseEnter={() => setHoveredConnectionId(line.id)}
                      onMouseLeave={() => setHoveredConnectionId(current => (current === line.id ? null : current))}
                      onFocus={() => setHoveredConnectionId(line.id)}
                      onBlur={() => setHoveredConnectionId(current => (current === line.id ? null : current))}
                      onClick={() => openConnectionDetails(line)}
                      onKeyDown={event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          openConnectionDetails(line);
                        }
                      }}
                    />
                    <circle className="eb-line-knot" cx={line.start.x} cy={line.start.y} r={isSelected || isHovered ? 7.5 : 6} />
                    <circle className="eb-line-knot" cx={line.end.x} cy={line.end.y} r={isSelected || isHovered ? 7.5 : 6} />
                    <circle className="eb-line-dot" cx={line.start.x} cy={line.start.y} r={isSelected || isHovered ? 4.2 : 3.2} />
                    <circle className="eb-line-dot" cx={line.end.x} cy={line.end.y} r={isSelected || isHovered ? 4.2 : 3.2} />
                    {showLabel && (
                      <foreignObject
                        x={line.mid.x - 82}
                        y={line.mid.y - 14}
                        width={164}
                        height={28}
                        className="eb-line-label-fo"
                      >
                        <button
                          type="button"
                          className={`eb-line-pill ${isSelected ? 'is-selected' : ''} ${line.legacy ? 'is-legacy' : ''}`}
                          onMouseEnter={() => setHoveredConnectionId(line.id)}
                          onMouseLeave={() => setHoveredConnectionId(current => (current === line.id ? null : current))}
                          onClick={() => openConnectionDetails(line)}
                          title={line.note || `${line.fromId} — ${line.toId}`}
                        >
                          {excerpt}
                        </button>
                      </foreignObject>
                    )}
                  </g>
                );
              })}
            </svg>
          )}

          {filteredItems.map((item, index) => {
            const pos = positions[item.nodeId] || defaultPosition(index);
            const isSelected = selectedId === item.nodeId;
            const isInspected = inspectedItemId === item.nodeId && !activeConnectionId;
            const isPairHighlighted = highlightedNodes.has(item.nodeId);
            const connCount = connectionCountByNode.get(item.nodeId) || 0;
            const isReviewed = item.nodeKind === 'evidence' && reviewedSet.has(item.nodeId);
            const isMarked = item.nodeKind === 'evidence' && markedSet.has(item.nodeId);
            const relatedNames = item.nodeKind === 'evidence'
              ? (item.relatedSuspects || []).map(id => suspectMap.get(id)?.name || id)
              : [];
            const relatedTimelineCount = (timelineByNode.get(item.nodeId) || []).length;

            const rotation = isMobile ? 0 : WALL_ROTATIONS[index % WALL_ROTATIONS.length];
            const pinTone = connCount > 0 ? 'is-crimson' : (item.nodeKind === 'suspect' ? 'is-brass' : 'is-red');

            return (
              <article
                key={item.nodeId}
                ref={el => {
                  if (el) cardRefs.current.set(item.nodeId, el);
                  else cardRefs.current.delete(item.nodeId);
                }}
                className={[
                  'eb-card',
                  materialClass(item),
                  item.nodeKind === 'suspect' ? 'is-suspect' : 'is-evidence',
                  isSelected ? 'is-selected' : '',
                  connCount > 0 ? 'is-connected' : '',
                  isInspected ? 'is-inspected' : '',
                  isPairHighlighted ? 'is-highlighted' : '',
                  isReviewed ? 'is-reviewed' : 'is-unreviewed',
                ].filter(Boolean).join(' ')}
                style={isMobile ? undefined : {
                  left: `${pos.x}%`,
                  top: `${pos.y}px`,
                  width: `${cardWidthPct}%`,
                  '--card-rot': `${rotation}deg`,
                }}
              >
                <span
                  ref={el => {
                    if (el) pinRefs.current.set(item.nodeId, el);
                    else pinRefs.current.delete(item.nodeId);
                  }}
                  className={`eb-pin ${pinTone} ${connCount > 0 ? 'has-string' : ''}`}
                  aria-hidden="true"
                />
                {hasTape(item) && <span className="eb-tape" aria-hidden="true" />}

                <div className="eb-card-top">
                  {!isMobile ? (
                    <button
                      type="button"
                      className="eb-drag-handle"
                      onPointerDown={event => startDrag(event, item, index)}
                      aria-label={`Drag ${item.nodeId} to reposition`}
                      title="Move pinned card"
                    >
                      <GripHorizontal size={13} />
                    </button>
                  ) : null}
                  <span className="eb-id-tag">{item.nodeId}</span>
                  <span className="eb-card-status">
                    {item.nodeKind === 'evidence'
                      ? (isReviewed ? 'REVIEWED' : 'UNREVIEWED')
                      : String(item.suspicionLevel || 'SUSPECT').toUpperCase()}
                  </span>
                  {isMarked && <Star size={12} className="eb-star" fill="currentColor" aria-label="Marked important" />}
                  {connCount > 0 && (
                    <span className="eb-conn-pill" title={`${connCount} saved connection${connCount === 1 ? '' : 's'}`}>
                      {connCount}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="eb-card-inspect"
                  onClick={() => openItemDetails(item)}
                  aria-label={`Inspect ${item.nodeId}: ${item.title}`}
                >
                  <CardThumbnail item={item} />
                  <div className="eb-card-body">
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    {(relatedNames.length > 0 || relatedTimelineCount > 0) && (
                      <div className="eb-card-meta">
                        {relatedNames.length > 0 && (
                          <span><UserRound size={11} /> {relatedNames[0]}{relatedNames.length > 1 ? ` +${relatedNames.length - 1}` : ''}</span>
                        )}
                        {relatedTimelineCount > 0 && (
                          <span><Activity size={11} /> {relatedTimelineCount} {relatedTimelineCount === 1 ? 'event' : 'events'}</span>
                        )}
                      </div>
                    )}
                  </div>
                </button>

                <div className="eb-card-actions">
                  <button
                    type="button"
                    className="eb-action-inspect"
                    onClick={() => openItemDetails(item)}
                  >
                    <Eye size={12} /> Inspect
                  </button>
                  <button
                    type="button"
                    className={`eb-action-connect ${isSelected ? 'is-selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectForConnect(item)}
                  >
                    {isSelected ? <><Check size={12} /> Selected</> : <><Link2 size={12} /> Connect</>}
                  </button>
                </div>
              </article>
            );
          })}

          {!filteredItems.length && (
            <div className="eb-empty-canvas">
              <p>{items.length ? 'No case items match this filter.' : 'No case materials are available on this board yet.'}</p>
              {items.length > 0 && (
                <button type="button" className="eb-ghost-btn" onClick={() => setFilter('all')}>Show all items</button>
              )}
            </div>
          )}
        </div>

        {/* Accessible Connection Summary Strip beneath canvas (also serves as primary list on mobile) */}
        {isMobile && (
          <section className="eb-mobile-connections" aria-label="Saved connections">
            <div className="eb-mobile-head">
              <div className="section-kicker">SAVED CONNECTIONS ({connections.length})</div>
              <small>Tap View to inspect, edit, or delete.</small>
            </div>
            {!connections.length ? (
              <p className="eb-empty-note">Start connecting clues. Select two evidence items and explain what you think links them.</p>
            ) : (
              <div className="eb-conn-list">
                {connections.map(conn => {
                  const a = itemMap.get(conn.fromId);
                  const b = itemMap.get(conn.toId);
                  return (
                    <article key={conn.id} className={`eb-conn-item ${activeConnectionId === conn.id ? 'is-active' : ''}`}>
                      <div className="eb-conn-pair">
                        <b>{a?.title || conn.fromId}</b>
                        <Link2 size={12} />
                        <b>{b?.title || conn.toId}</b>
                      </div>
                      <p>{conn.note || 'No reasoning recorded.'}</p>
                      <div className="eb-conn-item-foot">
                        <span>{conn.legacy ? 'Legacy link' : (formatStamp(conn.updatedAt || conn.createdAt) || 'Saved theory')}</span>
                        <div>
                          <button type="button" onClick={() => openConnectionDetails(conn)}>View</button>
                          {!conn.legacy && (
                            <button type="button" onClick={() => { openConnectionDetails(conn); setEditingId(conn.rawId); setEditNote(conn.note); setEditError(''); }}>Edit</button>
                          )}
                          <button type="button" className="is-danger" onClick={() => { setDeleteError(''); setConfirmDelete(conn); }}>Delete</button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* C. Evidence / Connection Details & Notebook Panel */}
      <aside className="eb-inspector card" aria-label="Board inspector">
        <div className="eb-tabs" role="tablist" aria-label="Inspector sections">
          <button
            type="button"
            role="tab"
            aria-selected={inspectorTab === 'details'}
            className={inspectorTab === 'details' ? 'active' : ''}
            onClick={() => setInspectorTab('details')}
          >
            Details
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inspectorTab === 'connections'}
            className={inspectorTab === 'connections' ? 'active' : ''}
            onClick={() => setInspectorTab('connections')}
          >
            Links <em>{connections.length}</em>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inspectorTab === 'notes'}
            className={inspectorTab === 'notes' ? 'active' : ''}
            onClick={() => setInspectorTab('notes')}
          >
            Notebook
          </button>
        </div>

        <div className="eb-inspector-body">
          {inspectorTab === 'details' && activeConnection && (
            <div className="eb-detail-view">
              <div className="eb-detail-head">
                <span className="section-kicker">{activeConnection.legacy ? 'LEGACY SUSPECT LINK' : 'SAVED THEORY'}</span>
                <button type="button" className="eb-icon-btn" aria-label="Close connection details" onClick={() => setActiveConnectionId(null)}><X size={14} /></button>
              </div>
              <div className="eb-pair-cards">
                {[activeConnection.fromId, activeConnection.toId].map(id => {
                  const node = itemMap.get(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className="eb-mini-node"
                      onClick={() => node && openItemDetails(node)}
                      disabled={!node}
                    >
                      <span>{id}</span>
                      <b>{node?.title || id}</b>
                      <small>{node ? (TYPE_LABEL[node.type] || node.type) : 'Case item'}</small>
                    </button>
                  );
                })}
              </div>

              {editingId === activeConnection.rawId && !activeConnection.legacy ? (
                <div className="eb-edit-box">
                  <label htmlFor="eb-edit-note">Update your reasoning</label>
                  <textarea
                    id="eb-edit-note"
                    value={editNote}
                    maxLength={1000}
                    onChange={event => { setEditNote(event.target.value); setEditError(''); }}
                    placeholder="Why do you think these two clues are connected?"
                  />
                  <div className="eb-char-count">{editNote.length} / 1,000</div>
                  {editError && <div className="eb-field-error" role="alert">{editError}</div>}
                  <div className="eb-edit-actions">
                    <button type="button" className="gold-button" disabled={saving || editNote.trim().length < 3} onClick={() => handleSaveEdit(activeConnection)}>
                      {saving ? 'SAVING...' : 'SAVE CHANGES'}
                    </button>
                    <button type="button" className="eb-ghost-btn" disabled={saving} onClick={() => { setEditingId(null); setEditError(''); }}>Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="eb-reasoning-box">
                    <span>INVESTIGATOR REASONING</span>
                    <p>{activeConnection.note || 'No reasoning recorded.'}</p>
                  </div>
                  <div className="eb-timestamps">
                    {activeConnection.createdAt && <span>Created: {formatStamp(activeConnection.createdAt)}</span>}
                    {activeConnection.updatedAt && activeConnection.updatedAt !== activeConnection.createdAt && (
                      <span>Updated: {formatStamp(activeConnection.updatedAt)}</span>
                    )}
                  </div>
                  <div className="eb-theory-caveat">
                    <ShieldAlert size={13} />
                    <span>Theory only — case evidence and facts remain unchanged.</span>
                  </div>
                  <div className="eb-detail-actions">
                    {!activeConnection.legacy && (
                      <button
                        type="button"
                        className="eb-ghost-btn"
                        onClick={() => { setEditingId(activeConnection.rawId); setEditNote(activeConnection.note); setEditError(''); }}
                      >
                        <Edit3 size={13} /> Edit reasoning
                      </button>
                    )}
                    <button
                      type="button"
                      className="eb-danger-btn"
                      onClick={() => { setDeleteError(''); setConfirmDelete(activeConnection); }}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {inspectorTab === 'details' && !activeConnection && inspectedItem && (
            <div className="eb-detail-view">
              <div className="eb-detail-head">
                <span className="section-kicker">{inspectedItem.nodeId} / {TYPE_LABEL[inspectedItem.type] || inspectedItem.type}</span>
                <button type="button" className="eb-icon-btn" aria-label="Close item details" onClick={() => setInspectedItemId(null)}><X size={14} /></button>
              </div>
              <CardThumbnail item={inspectedItem} large />
              <h3>{inspectedItem.title}</h3>
              <p className="eb-detail-copy">{inspectedItem.description}</p>

              <div className="eb-detail-actions is-stacked">
                <button
                  type="button"
                  className={`gold-button ${selectedId === inspectedItem.nodeId ? 'is-selected' : ''}`}
                  onClick={() => handleSelectForConnect(inspectedItem)}
                >
                  <Link2 size={14} /> {selectedId === inspectedItem.nodeId ? 'SELECTED — PICK ANOTHER' : 'SELECT TO CONNECT'}
                </button>
                {inspectedItem.nodeKind === 'evidence' && (
                  <button type="button" className="eb-ghost-btn" onClick={() => onInspect(inspectedItem)}>
                    <Eye size={13} /> Open full evidence record
                  </button>
                )}
              </div>

              {inspectedItem.nodeKind === 'evidence' ? (
                <div className="eb-detail-facts">
                  <div><span>STATUS</span><b>{reviewedSet.has(inspectedItem.nodeId) ? 'Reviewed' : 'Unreviewed'}</b></div>
                  <div><span>TIMESTAMP</span><b>{inspectedItem.timestamp || 'Not recorded'}</b></div>
                  <div><span>RELIABILITY</span><b>{inspectedItem.reliability || 'Unrated'}</b></div>
                  {inspectedItem.relatedSuspects?.length > 0 && (
                    <div>
                      <span>RELATED SUSPECTS</span>
                      <b>{inspectedItem.relatedSuspects.map(id => suspectMap.get(id)?.name || id).join(', ')}</b>
                    </div>
                  )}
                </div>
              ) : (
                <div className="eb-detail-facts">
                  <div><span>OCCUPATION</span><b>{inspectedItem.occupation || 'Unspecified'}</b></div>
                  <div><span>CLAIMED ALIBI</span><b>{inspectedItem.alibi || 'Not recorded'}</b></div>
                  <div><span>RELATIONSHIP</span><b>{inspectedItem.relationship || 'Not recorded'}</b></div>
                </div>
              )}

              {contentPreview(inspectedItem) && (
                <div className="eb-source-box">
                  <span>{inspectedItem.nodeKind === 'suspect' ? 'PROFILE SUMMARY' : 'SOURCE CONTENT'}</span>
                  <pre>{contentPreview(inspectedItem).slice(0, 420)}{contentPreview(inspectedItem).length > 420 ? '…' : ''}</pre>
                </div>
              )}

              {inspectedTimeline.length > 0 && (
                <div className="eb-sublist">
                  <span className="section-kicker">TIMELINE REFERENCES ({inspectedTimeline.length})</span>
                  {inspectedTimeline.slice(0, 3).map((ev, idx) => (
                    <div key={`${ev.timestamp}-${idx}`} className="eb-sublist-row">
                      <small>{ev.timestamp}</small>
                      <p>{ev.description}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="eb-sublist">
                <span className="section-kicker">CONNECTIONS ({inspectedConnections.length})</span>
                {!inspectedConnections.length ? (
                  <p className="eb-muted">Not connected to any other clues yet.</p>
                ) : inspectedConnections.map(conn => {
                  const otherId = conn.fromId === inspectedItem.nodeId ? conn.toId : conn.fromId;
                  const other = itemMap.get(otherId);
                  return (
                    <button key={conn.id} type="button" className="eb-linked-chip" onClick={() => openConnectionDetails(conn)}>
                      <Link2 size={12} />
                      <span><b>{other?.title || otherId}</b><small>{conn.note.slice(0, 52)}{conn.note.length > 52 ? '…' : ''}</small></span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {inspectorTab === 'details' && !activeConnection && !inspectedItem && (
            <div className="eb-inspector-empty">
              <Fingerprint size={28} />
              <h3>Inspect a clue or link</h3>
              <p>Click any evidence card to inspect its source details, or click a gold connection line to view, edit, or delete your theory reasoning.</p>
              <button type="button" className="eb-ghost-btn" onClick={() => setInspectorTab('connections')}>
                Browse {connections.length} {connections.length === 1 ? 'connection' : 'connections'}
              </button>
            </div>
          )}

          {inspectorTab === 'connections' && (
            <div className="eb-conn-panel">
              <div className="eb-detail-head">
                <span className="section-kicker">ALL CONNECTIONS ({connections.length})</span>
              </div>
              {!connections.length ? (
                <div className="eb-empty-note">
                  <Unlink2 size={18} />
                  <p>Start connecting clues. Select two evidence items and explain what you think links them.</p>
                </div>
              ) : (
                <div className="eb-conn-list">
                  {connections.map(conn => {
                    const a = itemMap.get(conn.fromId);
                    const b = itemMap.get(conn.toId);
                    return (
                      <article
                        key={conn.id}
                        className={`eb-conn-item ${activeConnectionId === conn.id ? 'is-active' : ''}`}
                        onMouseEnter={() => setHoveredConnectionId(conn.id)}
                        onMouseLeave={() => setHoveredConnectionId(current => (current === conn.id ? null : current))}
                      >
                        <div className="eb-conn-pair">
                          <b>{a?.title || conn.fromId}</b>
                          <Link2 size={12} />
                          <b>{b?.title || conn.toId}</b>
                        </div>
                        <p>{conn.note || 'No reasoning recorded.'}</p>
                        <div className="eb-conn-item-foot">
                          <span>{conn.legacy ? 'Legacy link' : (formatStamp(conn.updatedAt || conn.createdAt) || 'Saved theory')}</span>
                          <div>
                            <button type="button" onClick={() => openConnectionDetails(conn)}>View</button>
                            {!conn.legacy && (
                              <button type="button" onClick={() => { openConnectionDetails(conn); setEditingId(conn.rawId); setEditNote(conn.note); setEditError(''); }}>Edit</button>
                            )}
                            <button type="button" className="is-danger" onClick={() => { setDeleteError(''); setConfirmDelete(conn); }}>Delete</button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {inspectorTab === 'notes' && (
            <div className="eb-notes">
              <div className="section-kicker">PRIVATE FIELD NOTES</div>
              <h3>Detective notebook</h3>
              <p>Saved privately to this investigation session.</p>
              <textarea
                value={notes}
                onChange={event => saveNotes(event.target.value)}
                placeholder="Jot down observations, questions, and theories..."
                aria-label="Private detective field notes"
              />
              <div className={`autosave autosave-${notesSaveState}`}>
                <span className="status-dot" />
                {notesSaveState === 'saving' ? 'Saving notes...' : notesSaveState === 'error' ? 'Could not save. Check your connection.' : 'All notes saved'}
              </div>
              <div className="eb-theory-caveat">
                <Link2 size={13} />
                <span>Connections are your theory. Case evidence remains unchanged.</span>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Step 3: Connection Editor Modal */}
      {pendingPair && (
        <div className="eb-modal-backdrop" onClick={() => !saving && setPendingPair(null)}>
          <div className="eb-modal card" role="dialog" aria-modal="true" aria-labelledby="eb-connect-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Cancel connection" disabled={saving} onClick={() => setPendingPair(null)}>
              <X size={16} />
            </button>
            <div className="section-kicker">NEW THEORY CONNECTION</div>
            <h2 id="eb-connect-title">Why do you think these two clues are connected?</h2>

            <div className="eb-editor-pair">
              <div className="eb-editor-item">
                <CardThumbnail item={pendingPair.from} />
                <span>{pendingPair.from.nodeId}</span>
                <b>{pendingPair.from.title}</b>
                <small>{TYPE_LABEL[pendingPair.from.type] || pendingPair.from.type}</small>
              </div>
              <div className="eb-editor-bridge" aria-hidden="true"><Link2 size={16} /></div>
              <div className="eb-editor-item">
                <CardThumbnail item={pendingPair.to} />
                <span>{pendingPair.to.nodeId}</span>
                <b>{pendingPair.to.title}</b>
                <small>{TYPE_LABEL[pendingPair.to.type] || pendingPair.to.type}</small>
              </div>
            </div>

            <form onSubmit={handleSaveConnection}>
              <label htmlFor="eb-reasoning-input" className="field-label">
                YOUR REASONING <span>REQUIRED</span>
              </label>
              <textarea
                id="eb-reasoning-input"
                autoFocus
                maxLength={1000}
                value={reasoning}
                disabled={saving}
                onChange={event => { setReasoning(event.target.value); setEditorError(''); }}
                placeholder="Describe the timing overlap, contradiction, motive, or link you noticed..."
              />
              <div className="eb-char-count">{reasoning.length} / 1,000</div>
              {editorError && <div className="eb-field-error" role="alert">{editorError}</div>}
              <div className="eb-theory-caveat">
                <ShieldAlert size={13} />
                <span>Saved as your investigation theory, not a verified case fact.</span>
              </div>
              <div className="eb-modal-actions">
                <button type="button" className="eb-ghost-btn" disabled={saving} onClick={() => setPendingPair(null)}>Cancel</button>
                <button type="submit" className="gold-button" disabled={saving || reasoning.trim().length < 3}>
                  <Link2 size={14} /> {saving ? 'SAVING CONNECTION...' : 'SAVE CONNECTION'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="eb-modal-backdrop" onClick={() => !deleting && setConfirmDelete(null)}>
          <div className="eb-modal eb-modal-small card" role="dialog" aria-modal="true" aria-labelledby="eb-delete-title" onClick={event => event.stopPropagation()}>
            <div className="section-kicker">REMOVE CONNECTION</div>
            <h2 id="eb-delete-title">Delete this connection?</h2>
            <p className="eb-detail-copy">
              This will remove your link between <b>{itemMap.get(confirmDelete.fromId)?.title || confirmDelete.fromId}</b> and <b>{itemMap.get(confirmDelete.toId)?.title || confirmDelete.toId}</b>. The evidence items themselves will remain on the board.
            </p>
            {deleteError && <div className="eb-field-error" role="alert">{deleteError}</div>}
            <div className="eb-modal-actions">
              <button type="button" className="eb-ghost-btn" disabled={deleting} onClick={() => { setConfirmDelete(null); setDeleteError(''); }}>Cancel</button>
              <button type="button" className="eb-danger-btn is-solid" disabled={deleting} onClick={handleConfirmDelete}>
                <Trash2 size={13} /> {deleting ? 'Deleting...' : 'Delete connection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
