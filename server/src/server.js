import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Case as DefaultCase, Investigation as DefaultInvestigation } from './models.js';
import { generateCase, answerQuestion, analyseEvidence } from './gemini.js';

const sessionSchema = z.string().min(8).max(100);
function session(req, res, next) { const parsed = sessionSchema.safeParse(req.header('x-session-id')); if (!parsed.success) return res.status(400).json({ error: 'A valid investigation session is required.' }); req.sessionId = parsed.data; next(); }
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const mongoCache = globalThis.__mysteryRoomMongo ||= { promise: null, uri: null };
function classifyMongoError(error) {
  const code = error?.code || error?.cause?.code || null;
  const msg = String(error?.message || '');
  if (code === 8000 || /auth(?:entication)? failed|bad auth/i.test(msg)) return 'MONGO_AUTH_FAILED';
  if (/ENOTFOUND|ECONNREFUSED|querySrv|getaddrinfo/i.test(msg) || code === 'ENOTFOUND' || code === 'ECONNREFUSED') return 'MONGO_DNS_FAILED';
  if (error?.name === 'MongooseServerSelectionError' || /server selection timed out|whitelist|ip.*not.*allowed/i.test(msg)) return 'MONGO_NETWORK_OR_WHITELIST';
  if (/TLS|SSL|ERR_SSL/i.test(msg)) return 'MONGO_TLS_FAILED';
  return 'MONGO_CONNECT_FAILED';
}
function redactSecret(text, secret) {
  const raw = String(text || '');
  return secret ? raw.split(secret).join('[REDACTED]') : raw;
}
function getNormalizedMongoUri() {
  const raw = typeof process.env.MONGODB_URI === 'string' ? process.env.MONGODB_URI.trim() : '';
  if (!raw) {
    const error = new Error('MONGODB_URI is not configured.');
    error.statusCode = 503;
    error.code = 'MONGO_UNAVAILABLE';
    error.diagnostics = { reason: 'MONGO_URI_MISSING' };
    throw error;
  }
  // Detect accidental surrounding quotes pasted into deployment dashboards.
  if (!/^mongodb(?:\+srv)?:\/\//.test(raw)) {
    const error = new Error('MONGODB_URI must start with mongodb:// or mongodb+srv://.');
    error.statusCode = 503;
    error.code = 'MONGO_UNAVAILABLE';
    error.diagnostics = { reason: 'MONGO_URI_INVALID' };
    throw error;
  }
  return raw;
}
async function connectDatabase(requestId = null) {
  const uri = getNormalizedMongoUri();
  if (mongoose.connection.readyState === 1 && mongoCache.uri === uri) return mongoose.connection;
  if (mongoose.connection.readyState === 2 && mongoCache.promise && mongoCache.uri === uri) {
    await mongoCache.promise;
    return mongoose.connection;
  }
  const startedAt = Date.now();
  mongoCache.uri = uri;
  mongoCache.promise = mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15_000,
    connectTimeoutMS: 15_000,
    socketTimeoutMS: 45_000,
    maxPoolSize: 5,
    minPoolSize: 0,
    retryWrites: true,
  }).then(conn => {
    console.info(JSON.stringify({ level: 'info', event: 'mongodb_connected', requestId, durationMs: Date.now() - startedAt, dbName: mongoose.connection.name || null, readyState: mongoose.connection.readyState }));
    return conn;
  }).catch(error => {
    mongoCache.promise = null;
    const reason = classifyMongoError(error);
    const underlyingErrorCode = error.code || error.cause?.code || null;
    error.statusCode = 503;
    error.code = 'MONGO_UNAVAILABLE';
    error.stage = 'mongo_connect';
    error.diagnostics = { reason, durationMs: Date.now() - startedAt, readyState: mongoose.connection.readyState };
    console.error(JSON.stringify({
      level: 'error',
      event: 'mongodb_connection_failed',
      requestId,
      reason,
      errorName: error.name,
      errorCode: underlyingErrorCode,
      durationMs: Date.now() - startedAt,
      message: redactSecret(error.message, uri),
    }));
    throw error;
  });
  await mongoCache.promise;
  return mongoose.connection;
}
const publicCase = c => ({ id: c._id, caseTitle: c.caseTitle, caseDescription: c.caseDescription, category: c.category, difficulty: c.difficulty, status: c.status, location: c.location, incidentDate: c.incidentDate, investigationBackground: c.investigationBackground, createdAt: c.createdAt });
const publicAccusation = accusation => {
  if (!accusation) return null;
  const { suspectId, reasoning, supportingEvidence, correct, submittedAt, result } = accusation;
  const safeResult = result && (correct
    ? { heading: result.heading, culprit: result.culprit, proofEvidenceIds: result.proofEvidenceIds }
    : { heading: result.heading, selectedSuspect: result.selectedSuspect, overlookedEvidence: result.overlookedEvidence });
  return { suspectId, reasoning, supportingEvidence, correct, submittedAt, result: safeResult };
};
function progressMetrics(c, i) {
  const evidenceIds = new Set((c.publicCaseData.evidence || []).map(item => item.evidenceId));
  const suspectIds = new Set((c.publicCaseData.suspects || []).map(item => item.suspectId));
  const evidenceReviewed = new Set((i.reviewedEvidence || []).filter(id => evidenceIds.has(id))).size;
  const suspectsInterviewed = new Set((i.interviewedSuspects || []).filter(id => suspectIds.has(id))).size;
  const timelineReviewed = new Set((i.reviewedTimeline || []).filter(index => Number.isInteger(index) && index >= 0 && index < c.publicCaseData.timeline.length)).size;
  const connections = new Set();
  const addConnection = (fromId, toId) => {
    if (!fromId || !toId || fromId === toId) return;
    if (!evidenceIds.has(fromId) && !suspectIds.has(fromId)) return;
    if (!evidenceIds.has(toId) && !suspectIds.has(toId)) return;
    connections.add([fromId, toId].sort().join('|'));
  };
  for (const item of i.boardConnections || []) addConnection(item.fromId, item.toId);
  for (const item of i.linkedEvidence || []) if (item.suspectId) addConnection(item.evidenceId, item.suspectId);
  const accusationSubmitted = Boolean(i.accusation);
  const status = i.accusation?.correct ? 'solved' : accusationSubmitted ? 'accused' : 'investigating';
  const evidenceTotal = evidenceIds.size;
  const suspectsTotal = suspectIds.size;
  const timelineTotal = c.publicCaseData.timeline.length;
  const connectionCount = connections.size;
  const percent = Math.round(((evidenceReviewed / Math.max(evidenceTotal, 1)) + (suspectsInterviewed / Math.max(suspectsTotal, 1)) + (timelineReviewed / Math.max(timelineTotal, 1)) + (connectionCount > 0 ? 1 : 0) + (accusationSubmitted ? 1 : 0)) / 5 * 100);
  return { percent, status, evidenceReviewed, evidenceTotal, suspectsInterviewed, suspectsTotal, timelineReviewed, timelineTotal, connectionCount, accusationSubmitted };
}
function interviewSuggestions(suspect, caseData, history = [], citedEvidenceIds = [], theories = []) {
  const evidence = caseData.publicCaseData.evidence || [];
  const timeline = caseData.publicCaseData.timeline || [];
  const cited = new Set(citedEvidenceIds);
  const theoryEvidence = new Set(theories.flatMap(item => [item.fromId, item.toId]).filter(id => evidence.some(record => record.evidenceId === id)));
  const related = evidence.filter(item => item.relatedSuspects?.includes(suspect.suspectId));
  const output = [];
  const add = value => { if (value && !output.includes(value) && output.length < 3) output.push(value); };
  for (const item of evidence.filter(item => cited.has(item.evidenceId))) add(`Can you explain ${item.title} (${item.evidenceId}) in your account?`);
  const lastAnswer = [...history].reverse().find(item => item.role === 'assistant')?.content?.trim();
  if (lastAnswer) {
    const excerpt = lastAnswer.replace(/\s+/g, ' ').slice(0, 72).replace(/[“”"']/g, '');
    add(`Can you clarify your last statement about “${excerpt}${lastAnswer.length > 72 ? '…' : ''}”?`);
  }
  for (const item of related.filter(item => theoryEvidence.has(item.evidenceId))) add(`How does your account relate to my theory about ${item.title}?`);
  const event = timeline.find(item => item.relatedSuspect === suspect.suspectId || (item.supportingEvidenceIds || []).some(id => cited.has(id)));
  if (event) add(`How does your account fit the timeline entry at ${event.timestamp}?`);
  if (related[0]) add(`What can you tell me about ${related[0].title} (${related[0].evidenceId})?`);
  add(`Where were you on ${caseData.incidentDate || 'the night of the incident'}?`);
  if (suspect.alibi) add('Who can confirm your alibi?');
  if (output.length < 2 && suspect.alibi) add(`Can you clarify your stated alibi: “${String(suspect.alibi).slice(0, 80)}”?`);
  if (output.length < 2 && suspect.relationship) add(`What shaped your relationship with the victim as ${suspect.relationship}?`);
  return output.slice(0, 2);
}
export function createApp(dependencies = {}) {
 const Case = dependencies.CaseModel || DefaultCase;
 const Investigation = dependencies.InvestigationModel || DefaultInvestigation;
 const database = dependencies.database || mongoose;
 const generateCaseImpl = dependencies.generateCase || generateCase;
 const answerQuestionImpl = dependencies.answerQuestion || answerQuestion;
 const analyseEvidenceImpl = dependencies.analyseEvidence || analyseEvidence;
 const app = express();
 app.set('trust proxy', 1);
 const owned = async (caseId, sessionId) => { const c = await Case.findById(caseId); if (!c) return [null, null]; const inv = await Investigation.findOne({ caseId, sessionId }); return [c, inv]; };
 const normalizeOrigin = value => String(value || '').trim().replace(/\/+$/, '');
 const vercelOrigins = [
   process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`,
   process.env.VERCEL_BRANCH_URL && `https://${process.env.VERCEL_BRANCH_URL}`,
   process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
 ];
 const envOrigins = (process.env.CLIENT_ORIGIN || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173')).split(',');
 const allowedOrigins = [...new Set([...envOrigins, ...vercelOrigins].map(normalizeOrigin).filter(Boolean))];
 app.use(helmet());
 app.use(cors({ origin(origin, callback) { callback(null, !origin || allowedOrigins.includes(normalizeOrigin(origin))); }, optionsSuccessStatus: 204 }));
 app.use(express.json({ limit: '32kb' }));
 const activeConnectionWrites = new Set();
 const pairKey = (a, b) => [String(a || '').trim(), String(b || '').trim()].sort().join('|');
 app.use('/api', (req, res, next) => { req.requestId = randomUUID(); req.requestStartedAt = Date.now(); req.stage = 'request'; res.setHeader('x-request-id', req.requestId); next(); });
 // The investigation UI can legitimately issue several small API calls in a burst.
 app.use('/api', rateLimit({
   windowMs: 60_000, limit: 120,
   keyGenerator: req => req.get('x-session-id') || req.ip,
   standardHeaders: true, legacyHeaders: false,
   handler: (req, res, _next, options) => {
     const retryAfter = Number(res.getHeader('Retry-After')) || Math.ceil(options.windowMs / 1000);
     const details = { level: 'warn', event: 'api_rate_limited', requestId: req.requestId, method: req.method, path: req.originalUrl, status: 429, retryAfterSeconds: retryAfter };
     console.warn(JSON.stringify(details));
     res.status(429).json({ error: `Too many requests. Please wait ${retryAfter} seconds before trying again.`, code: 'RATE_LIMITED', requestId: req.requestId, retryAfterSeconds: retryAfter });
   }
 }));
 app.get('/api/health', async (req, res) => {
   let reason = null;
   if (!dependencies.database && database.connection.readyState !== 1) {
     try {
       await connectDatabase(req.requestId);
     } catch (error) {
       reason = error.diagnostics?.reason || 'MONGO_CONNECT_FAILED';
     }
   }
   const connected = database.connection.readyState === 1;
   res.json({ ok: true, database: connected, ...(connected || !reason ? {} : { databaseStatus: reason }) });
 });
 if (!dependencies.database) app.use('/api', (req, res, next) => {
   if (req.path === '/health') return next();
   connectDatabase(req.requestId).then(next).catch(error => {
     error.stage = 'mongo_connect';
     if (!error.statusCode) { error.statusCode = 503; error.code = 'MONGO_UNAVAILABLE'; }
     next(error);
   });
 });
app.get('/api/investigations',session,asyncRoute(async(req,res)=>{
  const investigations=await Investigation.find({sessionId:req.sessionId}).sort({updatedAt:-1}).lean();
  if(!investigations.length)return res.json({investigations:[]});
  const cases=await Case.find({_id:{$in:investigations.map(item=>item.caseId)}}).lean();
  const byId=new Map(cases.map(item=>[String(item._id),item]));
  const records=investigations.flatMap(item=>{
    const record=byId.get(String(item.caseId));
    if(!record)return [];
    const metrics=progressMetrics(record,item);
    return [{case:publicCase(record),status:metrics.status,progress:metrics.percent,score:item.score??null,counts:metrics,updatedAt:item.updatedAt}];
  });
  res.json({investigations:records});
}));

app.post('/api/cases/generate', session, asyncRoute(async (req,res)=>{
  let stage = 'request_validation';
  let stageStartedAt = Date.now();
  const completedStages = {};
  const markStage = nextStage => {
    completedStages[stage] = Date.now() - stageStartedAt;
    stage = nextStage;
    req.stage = nextStage;
    stageStartedAt = Date.now();
  };
  try {
    const input = z.object({ scenario: z.string().trim().min(20).max(1200), category: z.enum(['Murder Mystery','Theft','Disappearance','Corporate Espionage','Cyber Mystery','General Mystery']), difficulty: z.enum(['Easy','Medium','Hard','Expert']), suspectCount: z.number().int().min(3).max(6).default(4), complexity: z.enum(['Basic','Moderate','Complex']) }).parse(req.body);
    markStage('mongo_preflight');
    if (database.connection.readyState !== 1) { const error = new Error('MongoDB is not connected.'); error.code = 'MONGO_UNAVAILABLE'; error.statusCode = 503; error.stage = stage; throw error; }
    markStage('gemini_generation');
    const generated = await generateCaseImpl(input, { requestId: req.requestId });
    const caseDocument = { caseTitle: generated.caseTitle, caseDescription: generated.caseDescription, originalScenario: input.scenario, category: input.category, difficulty: input.difficulty, location: generated.location, incidentDate: generated.incidentDate, investigationBackground: generated.investigationBackground, publicCaseData: { suspects: generated.suspects.map(s=>({...s,avatar:s.name.split(' ').map(x=>x[0]).join('').slice(0,2)})), evidence: generated.evidence, timeline: generated.timeline }, secretSolution: { culpritId: generated.culpritId, culpritName: generated.culpritName, motive: generated.motive, method: generated.method, sequence: generated.sequence, innocentExplanations: generated.innocentExplanations, proofEvidenceIds: generated.proofEvidenceIds, contradictions: generated.contradictions } };
    markStage('mongo_case_and_investigation_save');
    const mongoSession = await database.startSession();
    let c;
    try {
      await mongoSession.withTransaction(async () => {
        [c] = await Case.create([caseDocument], { session: mongoSession });
        await Investigation.create([{ caseId: c._id, sessionId: req.sessionId }], { session: mongoSession });
      });
    } finally {
      await mongoSession.endSession();
    }
    completedStages[stage] = Date.now() - stageStartedAt;
    console.info(JSON.stringify({ level: 'info', event: 'case_generation_completed', requestId: req.requestId, stage: 'complete', durationMs: Date.now() - req.requestStartedAt, stageDurationsMs: completedStages, model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', suspectCount: generated.suspects.length, evidenceCount: generated.evidence.length }));
    res.status(201).json({ case: publicCase(c), suspects: c.publicCaseData.suspects, evidence: c.publicCaseData.evidence, timeline: c.publicCaseData.timeline });
  } catch (error) {
    error.stage ||= stage;
    error.diagnostics = { ...(error.diagnostics || {}), stageDurationMs: Date.now() - stageStartedAt, completedStageDurationsMs: completedStages };
    throw error;
  }
}));
app.get('/api/cases/:caseId', session, asyncRoute(async(req,res)=>{ const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Case not found.'}); res.json({case:publicCase(c)}); }));
for (const [route,key] of [['suspects','suspects'],['evidence','evidence'],['timeline','timeline']]) app.get(`/api/cases/:caseId/${route}`,session,asyncRoute(async(req,res)=>{ const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Case not found.'}); res.json({[key]:c.publicCaseData[key]}); }));
app.get('/api/investigations/:caseId',session,asyncRoute(async(req,res)=>{ const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); const metrics=progressMetrics(c,i); res.json({notes:i.notes,linkedEvidence:i.linkedEvidence,boardConnections:i.boardConnections||[],markedEvidence:i.markedEvidence,reviewedEvidence:i.reviewedEvidence||[],reviewedTimeline:i.reviewedTimeline||[],interviewedSuspects:i.interviewedSuspects||[],suspectConversations:i.suspectConversations||[],assistantConversation:i.assistantConversation,status:metrics.status,progressMetrics:metrics,accusation:publicAccusation(i.accusation),score:i.score,result:i.revealed&&i.accusation?c.secretSolution:i.accusation?publicAccusation(i.accusation).result:null,revealed:Boolean(i.revealed&&i.accusation)}); }));
app.post('/api/investigations/:caseId/review',session,asyncRoute(async(req,res)=>{ const data=z.object({kind:z.enum(['evidence','timeline']),id:z.union([z.string(),z.number()])}).parse(req.body); const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); if(data.kind==='evidence'){if(typeof data.id!=='string'||!c.publicCaseData.evidence.some(e=>e.evidenceId===data.id))return res.status(400).json({error:'Unknown evidence item.'});if(!i.reviewedEvidence.includes(data.id)){i.reviewedEvidence.push(data.id);}}else{const index=Number(data.id);if(!Number.isInteger(index)||index<0||index>=c.publicCaseData.timeline.length)return res.status(400).json({error:'Unknown timeline event.'});if(!i.reviewedTimeline.includes(index)){i.reviewedTimeline.push(index);}}await i.save();res.json({reviewedEvidence:i.reviewedEvidence,reviewedTimeline:i.reviewedTimeline,progressMetrics:progressMetrics(c,i)});}));
app.post('/api/investigations/:caseId/notes',session,asyncRoute(async(req,res)=>{ const {notes}=z.object({notes:z.string().max(10000)}).parse(req.body); const [,i]=await owned(req.params.caseId,req.sessionId); if(!i)return res.status(404).json({error:'Investigation not found.'}); i.notes=notes; await i.save(); res.json({notes:i.notes}); }));
app.post('/api/investigations/:caseId/markers',session,asyncRoute(async(req,res)=>{ const data=z.object({evidenceId:z.string().min(2),marked:z.boolean()}).parse(req.body); const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); if(!c.publicCaseData.evidence.some(e=>e.evidenceId===data.evidenceId))return res.status(400).json({error:'Unknown evidence item.'}); const current=new Set(i.markedEvidence||[]); if(data.marked)current.add(data.evidenceId);else current.delete(data.evidenceId); i.markedEvidence=[...current]; await i.save(); res.json({markedEvidence:i.markedEvidence,progressMetrics:progressMetrics(c,i)}); }));
app.post('/api/investigations/:caseId/links',session,asyncRoute(async(req,res)=>{ const data=z.object({evidenceId:z.string(),suspectId:z.string().optional().default(''),note:z.string().max(1000).default(''),important:z.boolean().default(false)}).parse(req.body); const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); const exists=c.publicCaseData.evidence.some(e=>e.evidenceId===data.evidenceId); if(!exists)return res.status(400).json({error:'Unknown evidence item.'}); if(data.suspectId&&!c.publicCaseData.suspects.some(s=>s.suspectId===data.suspectId))return res.status(400).json({error:'Unknown suspect.'}); const existing=i.linkedEvidence.find(link=>link.evidenceId===data.evidenceId&&(link.suspectId||'')===data.suspectId); const alreadyOnBoard=data.suspectId&&(i.boardConnections||[]).some(link=>(link.fromId===data.evidenceId&&link.toId===data.suspectId)||(link.toId===data.evidenceId&&link.fromId===data.suspectId)); if(existing){if(data.note)existing.note=data.note;}else if(!alreadyOnBoard)i.linkedEvidence.push({evidenceId:data.evidenceId,suspectId:data.suspectId,note:data.note}); if(data.important&&!i.markedEvidence.includes(data.evidenceId))i.markedEvidence.push(data.evidenceId); await i.save(); res.json({linkedEvidence:i.linkedEvidence,markedEvidence:i.markedEvidence,progressMetrics:progressMetrics(c,i)}); }));
app.delete('/api/investigations/:caseId/links/:linkId',session,asyncRoute(async(req,res)=>{ const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); const link=i.linkedEvidence.id(req.params.linkId); if(!link)return res.status(404).json({error:'Connection not found.'}); link.deleteOne(); await i.save(); res.json({linkedEvidence:i.linkedEvidence,markedEvidence:i.markedEvidence,progressMetrics:progressMetrics(c,i)}); }));
app.post('/api/investigations/:caseId/connections',session,asyncRoute(async(req,res)=>{
  const data=z.object({fromId:z.string().trim().min(2).max(64),toId:z.string().trim().min(2).max(64),note:z.string().trim().min(3,'Explain what connects these two items (at least 3 characters).').max(1000,'Keep your reasoning under 1,000 characters.')}).parse(req.body);
  const [c,i]=await owned(req.params.caseId,req.sessionId);
  if(!c||!i)return res.status(404).json({error:'Investigation not found.',code:'INVESTIGATION_NOT_FOUND',requestId:req.requestId});
  const validIds=new Set([...(c.publicCaseData.evidence||[]).map(e=>String(e.evidenceId||'').trim()),...(c.publicCaseData.suspects||[]).map(s=>String(s.suspectId||'').trim())]);
  if(data.fromId===data.toId)return res.status(400).json({error:'You cannot connect an item to itself. Choose two different items.',code:'SELF_CONNECTION',requestId:req.requestId});
  if(!validIds.has(data.fromId)||!validIds.has(data.toId))return res.status(400).json({error:'One or both selected items do not belong to this case.',code:'INVALID_PAIR',requestId:req.requestId});
  const normalized=pairKey(data.fromId,data.toId);
  const lockKey=`${req.sessionId}:${req.params.caseId}:${normalized}`;
  if(activeConnectionWrites.has(lockKey))return res.status(409).json({error:'This connection is already being saved. Please wait a moment.',code:'DUPLICATE_REQUEST',requestId:req.requestId});
  activeConnectionWrites.add(lockKey);
  try{
   const duplicate=(i.boardConnections||[]).some(x=>pairKey(x.fromId,x.toId)===normalized);
   const legacyDuplicate=(i.linkedEvidence||[]).some(x=>x.suspectId&&pairKey(x.evidenceId,x.suspectId)===normalized);
   if(duplicate||legacyDuplicate)return res.status(409).json({error:'That connection is already saved for this case.',code:'DUPLICATE_CONNECTION',requestId:req.requestId});
   const now=new Date();
   i.boardConnections=Array.isArray(i.boardConnections)?i.boardConnections:[];
   i.boardConnections.push({fromId:data.fromId,toId:data.toId,note:data.note,createdAt:now,updatedAt:now});
   const saved=i.boardConnections[i.boardConnections.length-1];
   if(!saved._id)saved._id=randomUUID();
   await i.save();
   res.json({boardConnections:i.boardConnections,progressMetrics:progressMetrics(c,i)});
  }finally{
   activeConnectionWrites.delete(lockKey);
  }
}));
app.patch('/api/investigations/:caseId/connections/:connectionId',session,asyncRoute(async(req,res)=>{
  const {note}=z.object({note:z.string().trim().min(3,'Explain what connects these two items (at least 3 characters).').max(1000,'Keep your reasoning under 1,000 characters.')}).parse(req.body);
  const [c,i]=await owned(req.params.caseId,req.sessionId);
  if(!c||!i)return res.status(404).json({error:'Investigation not found.',code:'INVESTIGATION_NOT_FOUND',requestId:req.requestId});
  const connection=(i.boardConnections||[]).find(item=>String(item._id)===req.params.connectionId);
  if(!connection)return res.status(404).json({error:'Connection not found.',code:'CONNECTION_NOT_FOUND',requestId:req.requestId});
  connection.note=note;
  connection.updatedAt=new Date();
  await i.save();
  res.json({boardConnections:i.boardConnections||[],progressMetrics:progressMetrics(c,i)});
}));
app.delete('/api/investigations/:caseId/connections/:connectionId',session,asyncRoute(async(req,res)=>{
  const [c,i]=await owned(req.params.caseId,req.sessionId);
  if(!c||!i)return res.status(404).json({error:'Investigation not found.',code:'INVESTIGATION_NOT_FOUND',requestId:req.requestId});
  const index=(i.boardConnections||[]).findIndex(item=>String(item._id)===req.params.connectionId);
  if(index<0)return res.status(404).json({error:'Connection not found.',code:'CONNECTION_NOT_FOUND',requestId:req.requestId});
  i.boardConnections.splice(index,1);
  await i.save();
  res.json({boardConnections:i.boardConnections||[],progressMetrics:progressMetrics(c,i)});
}));
app.post('/api/ai/:caseId/ask',session,asyncRoute(async(req,res)=>{ const {question}=z.object({question:z.string().trim().min(3).max(1000)}).parse(req.body); const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); const history=Array.isArray(i.assistantConversation)?i.assistantConversation:[]; const answer=await answerQuestionImpl(question,c,history); const reply=typeof answer?.answer==='string'?answer.answer.trim():''; if(!reply)return res.status(502).json({error:'The detective assistant returned an empty response. Please try again.',requestId:req.requestId}); const validEvidence=new Set((c.publicCaseData.evidence||[]).map(item=>item.evidenceId)); const citedEvidence=Array.isArray(answer.citedEvidence)?[...new Set(answer.citedEvidence.filter(id=>typeof id==='string'&&validEvidence.has(id)))]:[]; i.assistantConversation=[...history,{role:'user',content:question},{role:'assistant',content:reply,citedEvidence}].slice(-30);  await i.save(); res.json({answer:reply,citedEvidence,confidence:answer.confidence||'medium'}); }));
app.post('/api/ai/:caseId/interrogate',session,asyncRoute(async(req,res)=>{ const {question,suspectId}=z.object({question:z.string().trim().min(3).max(1000),suspectId:z.string().min(2)}).parse(req.body); const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); const suspect=c.publicCaseData.suspects.find(s=>s.suspectId===suspectId); if(!suspect)return res.status(400).json({error:'Unknown suspect.'}); const history=(i.suspectConversations||[]).filter(x=>x.suspectId===suspectId); const theories=[...(i.boardConnections||[]),...(i.linkedEvidence||[]).filter(item=>item.suspectId)].map(item=>({fromId:item.fromId||item.evidenceId,toId:item.toId||item.suspectId,note:String(item.note||'').slice(0,500)})).filter(item=>item.fromId&&item.toId&&(item.fromId===suspectId||item.toId===suspectId||c.publicCaseData.evidence.some(record=>record.relatedSuspects?.includes(suspectId)&&(record.evidenceId===item.fromId||record.evidenceId===item.toId)))); const answer=await answerQuestionImpl(question,c,history,suspect,{investigatorTheories:theories}); let reply=typeof answer?.answer==='string'?answer.answer.trim():''; const hidden=[c.secretSolution?.culpritName,c.secretSolution?.motive,c.secretSolution?.method,...(c.secretSolution?.sequence||[]),...(c.secretSolution?.innocentExplanations||[]),...(c.secretSolution?.contradictions||[])].filter(value=>typeof value==='string'&&value.trim().length>=5); const exposesSecret=hidden.some(value=>reply.toLocaleLowerCase().includes(value.trim().toLocaleLowerCase()))||new RegExp(`\\b(?:culprit|killer|thief|responsible)\\b.{0,50}\\b${String(c.secretSolution?.culpritName||'').split(/\\s+/).filter(Boolean).map(part=>part.replace(/[.*+?^${}()|[\\]\\\\]/g,'\\\\$&')).join('\\\\s+')}`, 'i').test(reply); if(!reply||exposesSecret)reply='I can only speak to what is established in the public case file. I do not know anything beyond those records.'; const validEvidence=new Set(c.publicCaseData.evidence.map(item=>item.evidenceId)); const citedEvidence=Array.isArray(answer?.citedEvidence)?[...new Set(answer.citedEvidence.filter(id=>validEvidence.has(id)))]:[]; const updatedHistory=[...history,{suspectId,role:'user',content:question},{suspectId,role:'assistant',content:reply}]; const response={citedEvidence,suggestedQuestions:interviewSuggestions(suspect,c,updatedHistory,citedEvidence,theories)}; i.suspectConversations.push({suspectId,role:'user',content:question},{suspectId,role:'assistant',content:reply,citedEvidence}); i.suspectConversations=i.suspectConversations.slice(-60); if(!i.interviewedSuspects.includes(suspectId)){i.interviewedSuspects.push(suspectId);} await i.save(); res.json({...response,answer:reply,confidence:answer?.confidence||'medium',interviewedSuspects:i.interviewedSuspects,progressMetrics:progressMetrics(c,i)}); }));
app.post('/api/ai/:caseId/analyse',session,asyncRoute(async(req,res)=>{ const {evidenceIds}=z.object({evidenceIds:z.array(z.string()).min(1).max(12)}).parse(req.body); const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); const chosen=c.publicCaseData.evidence.filter(e=>evidenceIds.includes(e.evidenceId)); if(chosen.length!==evidenceIds.length)return res.status(400).json({error:'Unknown evidence was selected.'}); const result=await analyseEvidenceImpl(chosen,c); res.json(result); }));
app.post('/api/investigations/:caseId/accuse',session,asyncRoute(async(req,res)=>{ const data=z.object({suspectId:z.string(),reasoning:z.string().max(2000).default(''),supportingEvidence:z.array(z.string()).max(12).default([])}).parse(req.body); const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); if(i.accusation)return res.status(409).json({error:'A final accusation has already been submitted.'}); if(!c.publicCaseData.suspects.some(s=>s.suspectId===data.suspectId))return res.status(400).json({error:'Select a valid suspect.'}); if(data.supportingEvidence.some(id=>!c.publicCaseData.evidence.some(e=>e.evidenceId===id)))return res.status(400).json({error:'One or more evidence references are invalid.'}); const correct=data.suspectId===c.secretSolution.culpritId; const hits=data.supportingEvidence.filter(id=>c.secretSolution.proofEvidenceIds.includes(id)).length; const evidenceScore=correct&&c.secretSolution.proofEvidenceIds.length?Math.round(30*Math.min(1,hits/Math.min(3,c.secretSolution.proofEvidenceIds.length))):0; const truthTerms=[c.secretSolution.motive,c.secretSolution.method,...c.secretSolution.sequence].join(' ').toLowerCase().match(/[a-z]{5,}/g)||[]; const reasonTerms=new Set(data.reasoning.toLowerCase().match(/[a-z]{5,}/g)||[]); const reasonHits=new Set(truthTerms.filter(term=>reasonTerms.has(term))).size; const reasonScore=correct&&data.reasoning.trim().length>=40&&reasonHits>=2?10:0; const reviewed=new Set(i.markedEvidence).size; const efficiency=correct?(reviewed<=5?10:reviewed<=7?8:reviewed<=10?5:0):0; const score=(correct?50:0)+evidenceScore+reasonScore+efficiency; i.accusation={...data,correct,submittedAt:new Date(),result:correct?{heading:'CASE SOLVED',culprit:c.secretSolution.culpritName,motive:c.secretSolution.motive,method:c.secretSolution.method,sequence:c.secretSolution.sequence,innocentExplanations:c.secretSolution.innocentExplanations,proofEvidenceIds:c.secretSolution.proofEvidenceIds,contradictions:c.secretSolution.contradictions}:{heading:'INVESTIGATION INCOMPLETE',selectedSuspect:c.publicCaseData.suspects.find(s=>s.suspectId===data.suspectId).name,overlookedEvidence:c.secretSolution.proofEvidenceIds.filter(id=>!data.supportingEvidence.includes(id))}}; i.score=score; i.status=correct?'solved':'accused'; await i.save(); res.json({correct,score,maxScore:100,result:publicAccusation(i.accusation).result,status:i.status,progressMetrics:progressMetrics(c,i)}); }));
app.get('/api/investigations/:caseId/result',session,asyncRoute(async(req,res)=>{ const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); if(!i.accusation)return res.status(403).json({error:'Submit an accusation before viewing the solution.'}); if(!i.revealed)return res.status(403).json({error:'Reveal the solution explicitly before viewing it.'}); res.json({result:c.secretSolution,score:i.score,correct:i.accusation.correct}); }));
app.post('/api/investigations/:caseId/reveal',session,asyncRoute(async(req,res)=>{ const [c,i]=await owned(req.params.caseId,req.sessionId); if(!c||!i)return res.status(404).json({error:'Investigation not found.'}); if(!i.accusation)return res.status(403).json({error:'Submit a final accusation before revealing the solution.'}); i.revealed=true; await i.save(); res.json({result:c.secretSolution,score:i.score??null,correct:i.accusation.correct,status:progressMetrics(c,i).status,revealed:true}); }));
app.use((err,req,res,next)=>{
  const validation = err instanceof z.ZodError;
  const status = validation ? 400 : Number(err.statusCode || (err.name === 'CastError' ? 400 : 500));
  const message = String(err.message || 'Unknown server error');
  const secrets = [process.env.GEMINI_API_KEY, process.env.MONGODB_URI].filter(Boolean);
  const redact = value => secrets.reduce((text, secret) => text.split(secret).join('[REDACTED]'), String(value || ''));
  const safeMessage = redact(message);
  const requestId = req.requestId || randomUUID();
  const details = { level: status >= 500 ? 'error' : 'warn', event: 'api_request_failed', requestId, method: req.method, path: req.originalUrl, status, stage: err.stage || req.stage || (validation ? 'request_validation' : 'request'), durationMs: req.requestStartedAt ? Date.now() - req.requestStartedAt : null, errorName: err.name, errorCode: err.code || err.cause?.code || null, message: safeMessage, ...(err.diagnostics ? { diagnostics: err.diagnostics } : {}) };
  if ((status === 429 || status === 503) && Number(err.diagnostics?.retryAfterSeconds) > 0) res.setHeader('Retry-After', String(Math.ceil(err.diagnostics.retryAfterSeconds)));
  console.error(JSON.stringify(details));
  if (validation) return res.status(status).json({ error: err.issues?.[0]?.message || 'The request fields are invalid.', requestId });
  const publicMessage = status === 400 ? 'The case request was invalid. Check the scenario and selected options.' : status === 503 && err.code === 'MONGO_UNAVAILABLE' ? 'The case database is temporarily unavailable. Check the MongoDB connection and try again.' : err.name === 'GeminiServiceError' ? err.message : err.name === 'CaseGenerationValidationError' ? 'Gemini returned an inconsistent case, so nothing was saved. Please try generating it again.' : status === 503 ? 'The case service is temporarily unavailable. Check the server configuration and try again.' : 'The server could not complete case generation. Check the backend log entry for this request ID.';
  res.status(status).json({ error: publicMessage, requestId });
});
 return app;
}

const app = createApp();
export default app;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 const port=process.env.PORT||4000;
 const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-mystery-room';
 mongoose.connect(uri).then(()=>app.listen(port,()=>console.log(JSON.stringify({level:'info',event:'server_ready',port,database:'connected',geminiModel:process.env.GEMINI_MODEL||'gemini-3.5-flash-lite'})))).catch(err=>{ console.error(JSON.stringify({level:'fatal',event:'mongodb_connection_failed',errorName:err.name,code:err.code||null,message:String(err.message||'').split(uri).join('[REDACTED]')})); process.exit(1);});
}
