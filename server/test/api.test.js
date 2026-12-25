import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/server.js';

const SESSION = 'api-test-session-001';
const secretSolution = {
  culpritId: 'S02', culpritName: 'R. Vale', motive: 'Private case motive',
  method: 'Private case method', sequence: ['Private event sequence'],
  innocentExplanations: ['Private innocent explanation'], proofEvidenceIds: ['E01', 'E02'],
  contradictions: ['Private contradiction'],
};
const suspects = [
  { suspectId: 'S01', name: 'A. North', age: 41, occupation: 'Archivist', profile: 'Profile', relationship: 'Colleague', motive: 'Possible motive', alibi: 'Alibi', personality: 'Reserved', suspicionLevel: 'low', avatar: 'AN' },
  { suspectId: 'S02', name: 'R. Vale', age: 39, occupation: 'Manager', profile: 'Profile', relationship: 'Manager', motive: 'Possible motive', alibi: 'Alibi', personality: 'Careful', suspicionLevel: 'high', avatar: 'RV' },
  { suspectId: 'S03', name: 'M. West', age: 33, occupation: 'Guard', profile: 'Profile', relationship: 'Guard', motive: 'Possible motive', alibi: 'Alibi', personality: 'Direct', suspicionLevel: 'medium', avatar: 'MW' },
];
const evidence = ['E01', 'E02'].map((evidenceId, index) => ({
  evidenceId, title: `Record ${evidenceId}`, type: index ? 'document' : 'chat',
  description: 'Public case evidence', content: `Evidence content ${evidenceId}`,
  timestamp: '2026-04-02T20:00:00Z', relatedSuspects: ['S02'], relevance: 'Case relevance', reliability: 'high',
}));
const timeline = [{ timestamp: '2026-04-02T20:00:00Z', description: 'A recorded event', relatedSuspect: 'S02', supportingEvidenceIds: ['E01'] }];

function makeCase(id = 'case-1') {
  return {
    _id: id, caseTitle: 'The Archive File', caseDescription: 'A fictional case.', category: 'Theft',
    difficulty: 'Medium', status: 'active', location: 'North Archive', incidentDate: '2026-04-02',
    investigationBackground: 'Public case background', createdAt: new Date('2026-04-01T00:00:00Z'),
    publicCaseData: { suspects: structuredClone(suspects), evidence: structuredClone(evidence), timeline: structuredClone(timeline) },
    secretSolution: structuredClone(secretSolution),
  };
}

function makeInvestigation(caseId = 'case-1', sessionId = SESSION) {
  return {
    _id: `investigation-${caseId}`, caseId, sessionId, notes: '', linkedEvidence: [], boardConnections: [],
    markedEvidence: [], reviewedEvidence: [], reviewedTimeline: [], interviewedSuspects: [],
    suspectConversations: [], assistantConversation: [], status: 'investigating', revealed: false,
    save: async () => {},
  };
}

function fixture({ seededCases = [makeCase()], seededInvestigations, generateCase: generateCaseStub, answerQuestion: answerQuestionStub } = {}) {
  const cases = new Map(seededCases.map(item => [String(item._id), item]));
  const investigations = new Map((seededInvestigations || seededCases.map(item => makeInvestigation(String(item._id)))).map(item => [`${item.caseId}:${item.sessionId}`, item]));
  let generatedCaseCalls = 0;
  let nextId = 1;
  const CaseModel = {
    findById: async id => cases.get(String(id)) || null,
    find: filter => ({ lean: async () => filter?._id?.$in ? filter._id.$in.map(id => cases.get(String(id))).filter(Boolean) : [...cases.values()] }),
    create: async documents => documents.map(document => {
      const record = { ...document, _id: `generated-case-${nextId++}`, createdAt: new Date() };
      cases.set(String(record._id), record);
      return record;
    }),
  };
  const InvestigationModel = {
    findOne: async ({ caseId, sessionId }) => investigations.get(`${caseId}:${sessionId}`) || null,
    find: () => ({ sort() { return this; }, lean: async () => [...investigations.values()] }),
    create: async documents => documents.map(document => {
      const record = makeInvestigation(String(document.caseId), document.sessionId);
      investigations.set(`${record.caseId}:${record.sessionId}`, record);
      return record;
    }),
  };
  const database = {
    connection: { readyState: 1 },
    startSession: async () => ({ withTransaction: async callback => callback(), endSession: async () => {} }),
  };
  const app = createApp({
    CaseModel, InvestigationModel, database,
    generateCase: async input => { generatedCaseCalls++; return (generateCaseStub || makeGeneratedCase)(input); },
    answerQuestion: answerQuestionStub || (async (_question, _case, _history, suspect) => ({ answer: suspect ? 'A stable public profile answer.' : 'A public-evidence hint.', citedEvidence: ['E01'], confidence: 'medium' })),
    analyseEvidence: async selected => ({ insights: [{ title: 'Compare records', description: 'Compare the selected public records.', evidenceIds: selected.map(item => item.evidenceId) }], contradictions: [], nextSteps: ['Inspect the cited record.'], confidence: 'medium' }),
  });
  return { app, cases, investigations, generatedCaseCalls: () => generatedCaseCalls };
}

function makeGeneratedCase(input) {
  const generatedSuspects = suspects.slice(0, input.suspectCount).map(person => ({ ...person, avatar: undefined }));
  return {
    caseTitle: 'Generated Archive Case', caseDescription: 'Generated case description', location: 'North Archive',
    incidentDate: '2026-04-02', investigationBackground: 'Generated background', culpritId: 'S02', culpritName: 'R. Vale',
    motive: secretSolution.motive, method: secretSolution.method, sequence: secretSolution.sequence,
    innocentExplanations: secretSolution.innocentExplanations, proofEvidenceIds: secretSolution.proofEvidenceIds,
    contradictions: secretSolution.contradictions, suspects: generatedSuspects, evidence: structuredClone(evidence), timeline: structuredClone(timeline),
  };
}

async function startApi(t, options) {
  const server = fixture(options).app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  const base = `http://127.0.0.1:${server.address().port}`;
  return async (path, { method = 'GET', body, sessionId = SESSION } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { ...(sessionId ? { 'x-session-id': sessionId } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    return { status: response.status, data };
  };
}

test('solution remains private until an accusation and explicit reveal', async t => {
  const request = await startApi(t);
  const earlyReveal = await request('/api/investigations/case-1/reveal', { method: 'POST', body: {} });
  assert.equal(earlyReveal.status, 403);
  assert.equal(JSON.stringify(earlyReveal.data).includes('Private case method'), false);
  const earlyRead = await request('/api/investigations/case-1');
  assert.equal(earlyRead.status, 200);
  assert.equal(earlyRead.data.result, null);
  assert.equal(earlyRead.data.revealed, false);
  assert.equal((await request('/api/investigations/case-1/result')).status, 403);
  const accusation = await request('/api/investigations/case-1/accuse', { method: 'POST', body: { suspectId: 'S02', reasoning: 'The two records conflict and the timeline supports this claim.', supportingEvidence: ['E01', 'E02'] } });
  assert.equal(accusation.status, 200);
  assert.equal(accusation.data.status, 'solved');
  assert.equal(JSON.stringify(accusation.data).includes('Private case method'), false);
  const reveal = await request('/api/investigations/case-1/reveal', { method: 'POST', body: {} });
  assert.equal(reveal.status, 200);
  assert.equal(reveal.data.result.method, secretSolution.method);
  assert.equal((await request('/api/investigations/case-1/result')).data.result.method, secretSolution.method);
});

test('generation validates input and returns only public case material', async t => {
  const setup = fixture();
  const request = await startApi(t, { generateCase: input => { setup.calledInput = input; return makeGeneratedCase(input); } });
  const invalid = await request('/api/cases/generate', { method: 'POST', body: { scenario: 'too short', category: 'Theft', difficulty: 'Medium', suspectCount: 3, complexity: 'Basic' } });
  assert.equal(invalid.status, 400);
  const generated = await request('/api/cases/generate', { method: 'POST', body: { scenario: 'A missing archive record creates a suspicious gap in the timeline.', category: 'Theft', difficulty: 'Medium', suspectCount: 3, complexity: 'Basic' } });
  assert.equal(generated.status, 201);
  assert.equal(generated.data.suspects.length, 3);
  assert.equal(generated.data.evidence.length, 2);
  assert.equal(JSON.stringify(generated.data).includes('secretSolution'), false);
  assert.equal(JSON.stringify(generated.data).includes('Private case method'), false);
});

test('Gemini failures are not reported as MongoDB failures', async t => {
  const request = await startApi(t, {
    generateCase: async () => {
      const error = new Error('The AI service is not configured.');
      error.name = 'GeminiServiceError';
      error.code = 'GEMINI_NOT_CONFIGURED';
      error.statusCode = 503;
      error.stage = 'gemini_generation';
      throw error;
    },
  });
  const response = await request('/api/cases/generate', {
    method: 'POST',
    body: { scenario: 'A missing archive record creates a suspicious gap in the timeline.', category: 'Theft', difficulty: 'Medium', suspectCount: 3, complexity: 'Basic' },
  });
  assert.equal(response.status, 503);
  assert.equal(response.data.error, 'The AI service is not configured.');
  assert.notEqual(response.data.error, 'The case database is temporarily unavailable. Check the MongoDB connection and try again.');
  assert.ok(response.data.requestId);
});

test('evidence review and marker add/remove are idempotent and update saved progress', async t => {
  const request = await startApi(t);
  const firstReview = await request('/api/investigations/case-1/review', { method: 'POST', body: { kind: 'evidence', id: 'E01' } });
  const secondReview = await request('/api/investigations/case-1/review', { method: 'POST', body: { kind: 'evidence', id: 'E01' } });
  assert.equal(firstReview.data.progressMetrics.evidenceReviewed, 1);
  assert.equal(secondReview.data.progressMetrics.evidenceReviewed, 1);
  assert.equal((await request('/api/investigations/case-1/review', { method: 'POST', body: { kind: 'evidence', id: 'E99' } })).status, 400);
  for (let i = 0; i < 2; i++) await request('/api/investigations/case-1/markers', { method: 'POST', body: { evidenceId: 'E01', marked: true } });
  let current = await request('/api/investigations/case-1');
  assert.deepEqual(current.data.markedEvidence, ['E01']);
  await request('/api/investigations/case-1/markers', { method: 'POST', body: { evidenceId: 'E01', marked: false } });
  current = await request('/api/investigations/case-1');
  assert.deepEqual(current.data.markedEvidence, []);
});

test('evidence/suspect links and board connections cannot duplicate each other', async t => {
  const request = await startApi(t);
  const link = { evidenceId: 'E01', suspectId: 'S02', note: 'Compare the time.' };
  const first = await request('/api/investigations/case-1/links', { method: 'POST', body: link });
  const repeated = await request('/api/investigations/case-1/links', { method: 'POST', body: { ...link, note: 'Updated note.' } });
  assert.equal(first.data.linkedEvidence.length, 1);
  assert.equal(repeated.data.linkedEvidence.length, 1);
  assert.equal(repeated.data.linkedEvidence[0].note, 'Updated note.');
  const duplicateBoard = await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'S02', toId: 'E01', note: 'Same relationship.' } });
  assert.equal(duplicateBoard.status, 409);
  const unique = await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'E02', toId: 'S01', note: 'Separate relationship.' } });
  assert.equal(unique.status, 200);
  assert.equal(unique.data.boardConnections.length, 1);
  const connectionId = unique.data.boardConnections[0]._id;
  assert.ok(connectionId);
  assert.equal(unique.data.progressMetrics.connectionCount, 2);
  assert.equal((await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'S01', toId: 'E02', note: 'Reversed duplicate.' } })).status, 409);
  assert.equal((await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'E02', toId: 'S03', note: '  ' } })).status, 400);
  assert.equal((await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'E01', toId: 'E01', note: 'Self connection.' } })).status, 400);
  assert.equal((await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'E99', toId: 'S01', note: 'Unknown evidence.' } })).status, 400);
  const edited = await request(`/api/investigations/case-1/connections/${connectionId}`, { method: 'PATCH', body: { note: 'Updated reasoning after review.' } });
  assert.equal(edited.data.boardConnections[0].note, 'Updated reasoning after review.');
  const refreshed = await request('/api/investigations/case-1');
  assert.equal(refreshed.data.boardConnections[0].note, 'Updated reasoning after review.');
  const removed = await request(`/api/investigations/case-1/connections/${connectionId}`, { method: 'DELETE' });
  assert.equal(removed.data.boardConnections.length, 0);
  assert.equal(removed.data.progressMetrics.connectionCount, 1);
});

test('notes persist and interrogation records the successful interview', async t => {
  const request = await startApi(t);
  const saved = await request('/api/investigations/case-1/notes', { method: 'POST', body: { notes: 'Check the archive timestamp.' } });
  assert.equal(saved.data.notes, 'Check the archive timestamp.');
  const interview = await request('/api/ai/case-1/interrogate', { method: 'POST', body: { suspectId: 'S02', question: 'Where were you that night?' } });
  assert.equal(interview.status, 200);
  assert.equal(interview.data.answer, 'A stable public profile answer.');
  assert.deepEqual(interview.data.interviewedSuspects, ['S02']);
  assert.equal(interview.data.progressMetrics.suspectsInterviewed, 1);
  assert.ok(interview.data.suggestedQuestions.some(question => question.includes('E01')));
  const followUp = await request('/api/ai/case-1/interrogate', { method: 'POST', body: { suspectId: 'S02', question: 'Can you clarify your evidence reference?' } });
  assert.ok(followUp.data.suggestedQuestions.some(question => question.includes('last statement')));
  const otherSuspect = await request('/api/ai/case-1/interrogate', { method: 'POST', body: { suspectId: 'S01', question: 'What was your role at the archive?' } });
  assert.equal(otherSuspect.status, 200);
  const detail = await request('/api/investigations/case-1');
  assert.equal(detail.data.suspectConversations.filter(item => item.suspectId === 'S02').length, 4);
  assert.equal(detail.data.suspectConversations.filter(item => item.suspectId === 'S01').length, 2);
  assert.deepEqual(detail.data.suspectConversations.find(item => item.suspectId === 'S02' && item.role === 'assistant').citedEvidence, ['E01']);
});

test('interrogation keeps suspect context separate and blocks hidden solution text', async t => {
  const seen = [];
  const request = await startApi(t, {
    answerQuestion: async (question, caseData, history, suspect, context) => {
      seen.push({ question, history: history.map(item => item.content), suspectId: suspect.suspectId, timeline: caseData.publicCaseData.timeline.length, theories: context.investigatorTheories });
      return { answer: `The culprit is ${caseData.secretSolution.culpritName}; ${caseData.secretSolution.method}`, citedEvidence: ['E01'] };
    },
  });
  const first = await request('/api/ai/case-1/interrogate', { method: 'POST', body: { suspectId: 'S02', question: 'Can you explain this evidence?' } });
  assert.equal(first.status, 200);
  assert.equal(first.data.answer.includes(secretSolution.method), false);
  assert.equal(first.data.answer.includes(secretSolution.culpritName), false);
  assert.ok(first.data.suggestedQuestions.some(question => question.includes('E01')));
  await request('/api/ai/case-1/interrogate', { method: 'POST', body: { suspectId: 'S01', question: 'Who can confirm your alibi?' } });
  assert.equal(seen[0].suspectId, 'S02');
  assert.equal(seen[0].timeline, 1);
  assert.deepEqual(seen[0].history, []);
  const detail = await request('/api/investigations/case-1');
  assert.deepEqual(detail.data.suspectConversations.filter(item => item.suspectId === 'S01').map(item => item.role), ['user', 'assistant']);
  assert.deepEqual(detail.data.suspectConversations.filter(item => item.suspectId === 'S02').map(item => item.role), ['user', 'assistant']);
  assert.equal(JSON.stringify(detail.data.suspectConversations).includes(secretSolution.method), false);
});

test('forensic scan accepts selected case evidence only', async t => {
  const request = await startApi(t);
  const result = await request('/api/ai/case-1/analyse', { method: 'POST', body: { evidenceIds: ['E01'] } });
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.insights[0].evidenceIds, ['E01']);
  assert.equal((await request('/api/ai/case-1/analyse', { method: 'POST', body: { evidenceIds: ['E99'] } })).status, 400);
});

test('case list and investigation detail share one progress summary', async t => {
  const record = makeCase();
  const investigation = makeInvestigation();
  delete investigation.boardConnections; // legacy persisted records predate this field
  investigation.markedEvidence = ['E02'];
  investigation.reviewedEvidence = ['E01', 'E01'];
  investigation.linkedEvidence = [{ evidenceId: 'E01', suspectId: 'S02' }, { evidenceId: 'E01', suspectId: 'S02' }];
  const request = await startApi(t, { seededCases: [record], seededInvestigations: [investigation] });
  const list = await request('/api/investigations');
  const detail = await request('/api/investigations/case-1');
  assert.equal(list.status, 200);
  assert.equal(list.data.investigations[0].progress, detail.data.progressMetrics.percent);
  assert.equal(detail.data.progressMetrics.evidenceReviewed, 1);
  assert.equal(detail.data.progressMetrics.connectionCount, 1);
  assert.equal(detail.data.progressMetrics.status, 'investigating');
  assert.deepEqual(detail.data.markedEvidence, ['E02']);
});

test('detective assistant validates input, sanitizes citations, persists history, and hides secretSolution', async t => {
  const request = await startApi(t, {
    answerQuestion: async () => ({ answer: 'Compare E01 with the recorded timeline.', citedEvidence: ['E01', 'E99', 'E01'], confidence: 'high' }),
  });
  const tooShort = await request('/api/ai/case-1/ask', { method: 'POST', body: { question: 'hi' } });
  assert.equal(tooShort.status, 400);
  const asked = await request('/api/ai/case-1/ask', { method: 'POST', body: { question: 'What stands out in the public evidence?' } });
  assert.equal(asked.status, 200);
  assert.equal(asked.data.answer, 'Compare E01 with the recorded timeline.');
  assert.deepEqual(asked.data.citedEvidence, ['E01']);
  assert.equal(JSON.stringify(asked.data).includes('Private case method'), false);
  assert.equal(JSON.stringify(asked.data).includes('secretSolution'), false);
  const detail = await request('/api/investigations/case-1');
  assert.equal(detail.data.assistantConversation.length, 2);
  assert.equal(detail.data.assistantConversation[0].role, 'user');
  assert.equal(detail.data.assistantConversation[1].role, 'assistant');
  assert.deepEqual(detail.data.assistantConversation[1].citedEvidence, ['E01']);
});

test('detective assistant rejects empty or failing AI responses without corrupting history', async t => {
  const request = await startApi(t, {
    answerQuestion: async () => ({ answer: '   ', citedEvidence: ['E01'], confidence: 'low' }),
  });
  const emptyReply = await request('/api/ai/case-1/ask', { method: 'POST', body: { question: 'Who left the door unlocked?' } });
  assert.equal(emptyReply.status, 502);
  const detail = await request('/api/investigations/case-1');
  assert.equal(detail.data.assistantConversation.length, 0);
});

test('board connections enforce strict validation, timestamps, cross-case isolation, and deletion without touching evidence', async t => {
  const otherCase = makeCase('case-2');
  otherCase.publicCaseData.evidence = [{
    evidenceId: 'E50', title: 'Other Case Record', type: 'document',
    description: 'Belongs to another case', content: 'Private',
    timestamp: '2026-04-03T10:00:00Z', relatedSuspects: ['S01'], relevance: 'Other case', reliability: 'high',
  }];
  const request = await startApi(t, { seededCases: [makeCase('case-1'), otherCase] });

  // Unauthorized / missing session
  assert.equal((await request('/api/investigations/case-1/connections', { method: 'POST', sessionId: '', body: { fromId: 'E01', toId: 'E02', note: 'Missing session' } })).status, 400);
  assert.equal((await request('/api/investigations/case-1/connections', { method: 'POST', sessionId: 'other-session-999', body: { fromId: 'E01', toId: 'E02', note: 'Wrong session' } })).status, 404);

  // Self-connection & cross-case evidence & empty reasoning
  const selfRes = await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'E01', toId: ' E01 ', note: 'Self link attempt' } });
  assert.equal(selfRes.status, 400);
  assert.equal(selfRes.data.code, 'SELF_CONNECTION');
  const crossRes = await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'E01', toId: 'E50', note: 'Cross case link' } });
  assert.equal(crossRes.status, 400);
  assert.equal(crossRes.data.code, 'INVALID_PAIR');
  assert.equal((await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'E01', toId: 'E02', note: '   ' } })).status, 400);

  // Create normalized pair with timestamps
  const created = await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: ' E01 ', toId: 'E02', note: 'Both happen around 20:00.' } });
  assert.equal(created.status, 200);
  const conn = created.data.boardConnections[0];
  assert.equal(conn.fromId, 'E01');
  assert.equal(conn.toId, 'E02');
  assert.ok(conn.createdAt);
  assert.ok(conn.updatedAt);

  // Reversed duplicate rejected
  const revDup = await request('/api/investigations/case-1/connections', { method: 'POST', body: { fromId: 'E02', toId: 'E01', note: 'Duplicate reversed pair.' } });
  assert.equal(revDup.status, 409);
  assert.equal(revDup.data.code, 'DUPLICATE_CONNECTION');

  // Edit updates note & updatedAt
  const prevUpdated = conn.updatedAt;
  await new Promise(r => setTimeout(r, 15));
  const edited = await request(`/api/investigations/case-1/connections/${conn._id}`, { method: 'PATCH', body: { note: 'Updated theory after reviewing timeline.' } });
  assert.equal(edited.status, 200);
  assert.equal(edited.data.boardConnections[0].note, 'Updated theory after reviewing timeline.');
  assert.notEqual(edited.data.boardConnections[0].updatedAt, prevUpdated);

  // Delete removes connection without deleting evidence
  const deleted = await request(`/api/investigations/case-1/connections/${conn._id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.data.boardConnections.length, 0);
  const evList = await request('/api/cases/case-1/evidence');
  assert.equal(evList.data.evidence.length, 2);
});
