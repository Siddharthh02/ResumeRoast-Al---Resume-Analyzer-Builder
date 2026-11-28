const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const mongoose = require('mongoose');
const { OAuth2Client } = require('google-auth-library');
require('dotenv').config();

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const googleClient = process.env.GOOGLE_CLIENT_ID
  ? new OAuth2Client(process.env.GOOGLE_CLIENT_ID)
  : null;

app.use(express.static('public'));
app.use(express.json({ limit: '2mb' }));

// 1. MongoDB Atlas Connection & Schema
let dbConnected = false;

if (process.env.MONGODB_URI && !process.env.MONGODB_URI.includes('YOUR_MONGODB')) {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
      dbConnected = true;
      console.log('✅ Connected to MongoDB Atlas (Free Tier)');
    })
    .catch(err => console.error('⚠️ MongoDB connection failed:', err.message));
} else {
  console.log('ℹ️ MONGODB_URI not configured yet.');
}

const ResumeRecordSchema = new mongoose.Schema({
  userEmail: { type: String, required: true, index: true },
  userName: { type: String, default: 'User' },
  userPicture: { type: String, default: '' },
  fileName: { type: String, default: 'Pasted Resume' },
  targetRole: { type: String, required: true },
  overallScore: { type: Number, required: true },
  subscores: {
    impact: Number,
    ats: Number,
    verbs: Number,
    brevity: Number
  },
  rawText: { type: String, required: true },
  analysisData: { type: Object, required: true },
  createdAt: { type: Date, default: Date.now }
});

const ResumeRecord = mongoose.model('ResumeRecord', ResumeRecordSchema);

// 2. Google Auth Config & Verification
app.get('/api/auth/config', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID && !process.env.GOOGLE_CLIENT_ID.includes('YOUR_GOOGLE')
    ? process.env.GOOGLE_CLIENT_ID
    : '';
  res.json({ googleClientId: clientId, dbConnected });
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ error: 'Missing Google credential' });
    if (!googleClient) return res.status(400).json({ error: 'GOOGLE_CLIENT_ID not set on server' });

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    const payload = ticket.getPayload();

    res.json({
      user: {
        email: payload.email,
        name: payload.name,
        picture: payload.picture
      }
    });
  } catch (err) {
    res.status(401).json({ error: 'Invalid Google token: ' + err.message });
  }
});

// 3. PDF Extractor
app.post('/api/extract-pdf', upload.single('resumePdf'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No PDF uploaded' });
    const data = await pdfParse(req.file.buffer);
    const cleanText = (data.text || '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!cleanText) {
      return res.status(400).json({ error: 'Could not extract text (PDF might be a scanned image).' });
    }
    res.json({ text: cleanText, fileName: req.file.originalname });
  } catch (err) {
    res.status(500).json({ error: 'PDF parse failed: ' + err.message });
  }
});

// 4. Deterministic AI Roast & Full Resume Rewrite
app.post('/api/roast', async (req, res) => {
  try {
    const { resumeText, role, jdText } = req.body;
    if (!resumeText || resumeText.trim().length < 20) {
      return res.status(400).json({ error: 'Resume text is too short.' });
    }

    const targetRole = role || 'Full-Stack Software Engineer';

    const prompt = `You are a strict, brutally honest technical recruiter and ATS engine.
Analyze the candidate's document strictly against the Target Job Role: "${targetRole}" and Target JD: "${jdText || 'Standard industry expectations for ' + targetRole}".

CRITICAL EVALUATION RULES:
1. DOCUMENT & ROLE FIT CHECK: First verify if this text is actually a resume AND whether the candidate's background fits "${targetRole}".
   - If it is NOT a resume, set "isValidResume": false, "overallScore": 5, and explain why.
   - If it IS a resume, evaluate how well their actual skills/projects match "${targetRole}". If unrelated to "${targetRole}", "overallScore" MUST be low (15-38).
2. GENUINE, SPECIFIC BULLET ISSUES: Give a SPECIFIC, unique diagnosis for why THAT exact line is weak. NEVER repeat the same boilerplate issue string across bullets.
3. FULL RESUME REWRITE ("fixedResume"): Rewrite the candidate's ENTIRE resume tailored for "${targetRole}" while staying truthful to their real background.

Return ONLY valid JSON with these exact keys:
- "isValidResume": boolean
- "overallScore": number (0 to 100)
- "subscores": { "impact": number, "ats": number, "verbs": number, "brevity": number }
- "cliches": array of exact weak/cliché phrases found in the text
- "gentle": array of 2 specific critique paragraphs
- "recruiter": array of 2 sharp recruiter critique paragraphs
- "ramsay": array of 2 hilarious, savage Gordon Ramsay critique paragraphs
- "bulletRewrites": array of 3-5 objects { "original": "exact line from resume", "reason": "specific unique diagnosis", "rewritten": "strong XYZ-formula rewrite" }
- "matchedKeywords": array of matched keywords
- "missingKeywords": array of 6-8 critical missing ATS keywords
- "fixedResume": {
    "name": "Candidate full name",
    "title": "${targetRole}",
    "email": "email",
    "phone": "phone",
    "location": "location",
    "link": "linkedin/github",
    "summary": "Rewritten 2-3 sentence summary",
    "experience": [
      { "role": "Role/Project", "company": "Company/Stack", "dates": "Dates", "bullets": ["3-5 strong XYZ bullets"] }
    ],
    "education": [
      { "degree": "Degree", "school": "College", "year": "Year" }
    ],
    "skills": ["8-12 skills"]
  }

Resume Text:
${resumeText.slice(0, 5000)}`;

    const models = [
      'openai/gpt-oss-20b',
      'openai/gpt-oss-120b',
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant'
    ];

    let groqData = null;
    let lastErr = 'Groq API error';

    for (const model of models) {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: 'You are a deterministic ATS & resume evaluation API. Output strictly valid JSON.' },
            { role: 'user', content: prompt }
          ],
          response_format: { type: 'json_object' },
          temperature: 0,
          seed: 42
        })
      });
      const d = await r.json();
      if (r.ok && d.choices?.[0]?.message?.content) {
        groqData = d;
        break;
      }
      lastErr = d.error?.message || lastErr;
    }

    if (!groqData) return res.status(502).json({ error: `Groq models failed: ${lastErr}` });
    res.json(JSON.parse(groqData.choices[0].message.content));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. MongoDB Resume History CRUD Routes
app.post('/api/resumes/save', async (req, res) => {
  try {
    if (!dbConnected) return res.status(503).json({ error: 'MongoDB not connected' });
    const { userEmail, userName, userPicture, fileName, targetRole, overallScore, subscores, rawText, analysisData } = req.body;
    if (!userEmail) return res.status(400).json({ error: 'User email required' });

    const doc = await ResumeRecord.create({
      userEmail,
      userName,
      userPicture,
      fileName: fileName || 'Pasted Resume',
      targetRole,
      overallScore,
      subscores,
      rawText,
      analysisData
    });
    res.json({ saved: true, id: doc._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/resumes', async (req, res) => {
  try {
    if (!dbConnected) return res.json({ records: [], dbConnected: false });
    const { email } = req.query;
    if (!email) return res.status(400).json({ error: 'Email query required' });

    const records = await ResumeRecord.find({ userEmail: email })
      .sort({ createdAt: -1 })
      .limit(25);
    res.json({ records, dbConnected: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/resumes/:id', async (req, res) => {
  try {
    if (!dbConnected) return res.status(503).json({ error: 'MongoDB not connected' });
    await ResumeRecord.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🔥 ResumeRoast AI running at http://localhost:${PORT}`));
