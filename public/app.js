document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

const SAMPLES = {
  swe: {
    role: 'Junior Software Engineer',
    jd: 'Looking for a Full Stack Engineer skilled in Node.js, React, REST APIs, MongoDB, Docker, CI/CD, and system performance optimization.',
    text: `Rahul Verma | rahul@email.com | github.com/rahul
Summary: Hardworking computer science student passionate about coding and teamwork.
Experience:
- Worked on a web app using JavaScript and Node.js.
- Helped the team fix bugs and improve website speed.
- Built a college project using React and MongoDB.
Skills: HTML, CSS, JavaScript, Node.js, React, Git
Education: B.Tech CSE, 2026`
  },
  intern: {
    role: 'Growth Marketing Intern',
    jd: 'Seeking data-driven Marketing Intern with experience in SEO, Google Analytics, A/B testing, conversion rate optimization, and campaign ROI.',
    text: `Priya Nair | priya@email.com
Summary: Dynamic, self-motivated go-getter with strong communication skills and out-of-the-box thinking.
Experience:
- Responsible for social media posts on Instagram and LinkedIn.
- Assisted senior managers with marketing campaigns and presentations.
- Worked collaboratively in a fast-paced environment.
Skills: Communication, MS Word, Instagram, Teamwork, Leadership`
  },
  pm: {
    role: 'Senior Product Manager',
    jd: 'Lead product roadmap, user research, SQL analytics, A/B experimentation, KPI growth, and cross-functional agile squads.',
    text: `Arjun Mehta | arjun@email.com
Summary: Experienced Product Manager who loves building user-centric products and leading agile teams.
Experience:
- Managed product backlog and worked with engineers and designers.
- Launched new checkout flow for mobile app users.
- Conducted user interviews and analyzed customer feedback.
Skills: Product Strategy, Jira, Agile, Roadmapping, Stakeholder Management`
  }
};

document.getElementById('sampleSelect').addEventListener('change', (e) => {
  const s = SAMPLES[e.target.value];
  if (!s) return;
  document.getElementById('resumeText').value = s.text;
  document.getElementById('targetRole').value = s.role;
  document.getElementById('jobDesc').value = s.jd;
});

const pdfInput = document.getElementById('pdfInput');
pdfInput.addEventListener('change', () => {
  if (pdfInput.files[0]) {
    document.getElementById('fileLabel').textContent = `✅ Ready: ${pdfInput.files[0].name}`;
  }
});

let latestAnalysis = null;

document.getElementById('analyzeBtn').addEventListener('click', async () => {
  const resumeText = document.getElementById('resumeText').value.trim();
  const pdfFile = pdfInput.files[0];

  if (!resumeText && !pdfFile) {
    alert('Pehle resume text paste karein, PDF upload karein, ya upar se Sample Resume select karein!');
    return;
  }

  document.getElementById('emptyState').classList.add('hidden');
  document.getElementById('resultContent').classList.add('hidden');
  document.getElementById('loadingState').classList.remove('hidden');

  try {
    const formData = new FormData();
    if (pdfFile) formData.append('resumePdf', pdfFile);
    formData.append('resumeText', resumeText);
    formData.append('role', document.getElementById('targetRole').value);
    formData.append('tone', document.getElementById('roastTone').value);
    formData.append('jobDesc', document.getElementById('jobDesc').value);

    const res = await fetch('/api/roast', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Server error');

    latestAnalysis = data;
    renderResults(data);
  } catch (err) {
    alert('Error: ' + err.message);
    document.getElementById('emptyState').classList.remove('hidden');
  } finally {
    document.getElementById('loadingState').classList.add('hidden');
  }
});

function setSubBar(textId, barId, val) {
  const num = Math.max(10, Math.min(100, val || 65));
  document.getElementById(textId).textContent = `${num}%`;
  document.getElementById(barId).style.width = `${num}%`;
}

function renderResults(data) {
  document.getElementById('resultContent').classList.remove('hidden');

  const score = Math.max(0, Math.min(100, data.score || 62));
  document.getElementById('scoreValue').textContent = score;
  const offset = 326.7 - (score / 100) * 326.7;
  const circle = document.getElementById('scoreCircle');
  circle.style.strokeDashoffset = offset;
  circle.style.stroke = score >= 75 ? '#10b981' : score >= 50 ? '#6366f1' : '#f43f5e';

  setSubBar('sImpact', 'bImpact', data.subScores?.impact || score - 8);
  setSubBar('sKeywords', 'bKeywords', data.subScores?.keywords || score - 5);
  setSubBar('sClarity', 'bClarity', data.subScores?.clarity || score + 4);
  setSubBar('sFormat', 'bFormat', data.subScores?.formatting || score + 7);

  document.getElementById('verdictSummary').textContent = data.verdict || 'Analysis complete.';

  document.getElementById('roastList').innerHTML = (data.roast || [])
    .map(r => `<li>${r}</li>`).join('');

  document.getElementById('keywordChips').innerHTML = (data.missingKeywords || [])
    .map(k => `<span class="chip" onclick="navigator.clipboard.writeText('${k}')">+ ${k}</span>`).join('');

  document.getElementById('upgradesList').innerHTML = (data.upgrades || [])
    .map(u => `<div class="upgrade-item"><div class="before-txt">❌ ${u.before}</div><div class="after-txt">✅ ${u.after}</div></div>`).join('');
}

document.getElementById('sendToBuilderBtn').addEventListener('click', () => {
  if (latestAnalysis) {
    if (latestAnalysis.improvedSummary) document.getElementById('bSummary').value = latestAnalysis.improvedSummary;
    if (latestAnalysis.upgrades?.length) {
      document.getElementById('bExperience').value = latestAnalysis.upgrades.map(u => u.after).join('\n');
    }
    if (latestAnalysis.missingKeywords?.length) {
      document.getElementById('bSkills').value += ', ' + latestAnalysis.missingKeywords.join(', ');
    }
    syncPreview();
  }
  document.querySelector('[data-tab="build-tab"]').click();
});

function syncPreview() {
  document.getElementById('pName').textContent = document.getElementById('bName').value;
  document.getElementById('pTitle').textContent = document.getElementById('bTitle').value;
  document.getElementById('pContact').textContent = document.getElementById('bContact').value;
  document.getElementById('pSummary').textContent = document.getElementById('bSummary').value;
  document.getElementById('pExpRole').textContent = document.getElementById('bExpRole').value;
  document.getElementById('pExpDate').textContent = document.getElementById('bExpDate').value;
  document.getElementById('pSkills').textContent = document.getElementById('bSkills').value;
  document.getElementById('pEducation').textContent = document.getElementById('bEducation').value;

  const bullets = document.getElementById('bExperience').value.split('\n').map(b => b.trim()).filter(Boolean);
  document.getElementById('pExperience').innerHTML = bullets.map(b => `<li>${b}</li>`).join('');
}

['bName', 'bTitle', 'bContact', 'bSummary', 'bExpRole', 'bExpDate', 'bExperience', 'bSkills', 'bEducation'].forEach(id => {
  document.getElementById(id).addEventListener('input', syncPreview);
});

document.getElementById('templateSelect').addEventListener('change', (e) => {
  const sheet = document.getElementById('resumePreview');
  sheet.className = `a4-sheet tpl-${e.target.value}`;
});

document.getElementById('accentPicker').addEventListener('input', (e) => {
  document.documentElement.style.setProperty('--cv-accent', e.target.value);
});

document.getElementById('strengthenBtn').addEventListener('click', () => {
  const box = document.getElementById('bExperience');
  const lines = box.value.split('\n').filter(Boolean);
  box.value = lines.map(l =>
    l.includes('%') ? l : `Spearheaded ${l.replace(/^[-•]\s*/, '').toLowerCase()}, achieving 35% measurable efficiency improvement.`
  ).join('\n');
  syncPreview();
});

document.getElementById('printPdfBtn').addEventListener('click', () => window.print());
syncPreview();
