let latestData = null;

document.getElementById('analyzeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById('resumeFile');
  const jobRole = document.getElementById('jobRole').value;
  const submitBtn = document.getElementById('submitBtn');
  const statusMsg = document.getElementById('statusMsg');

  if (!fileInput.files[0]) return;

  const formData = new FormData();
  formData.append('resume', fileInput.files[0]);
  formData.append('jobRole', jobRole);

  submitBtn.disabled = true;
  statusMsg.textContent = '⏳ Gemini is analyzing and roasting your resume...';

  try {
    const res = await fetch('/api/analyze', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');

    latestData = data;
    document.getElementById('resultsSection').classList.remove('hidden');
    document.getElementById('rewrittenSection').classList.add('hidden');

    document.getElementById('atsScore').textContent = data.atsScore;
    document.getElementById('roastText').textContent = data.roast;

    const kwContainer = document.getElementById('keywordsList');
    kwContainer.innerHTML = '';
    data.missingKeywords.forEach((kw) => {
      const span = document.createElement('span');
      span.className = 'tag';
      span.textContent = kw;
      kwContainer.appendChild(span);
    });

    document.getElementById('fbSummary').textContent = data.sectionFeedback.summary;
    document.getElementById('fbExperience').textContent = data.sectionFeedback.experience;
    document.getElementById('fbSkills').textContent = data.sectionFeedback.skills;
    statusMsg.textContent = '';
  } catch (err) {
    statusMsg.textContent = '❌ ' + err.message;
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById('fixBtn').addEventListener('click', () => {
  if (!latestData || !latestData.rewrittenResume) return;
  const r = latestData.rewrittenResume;

  document.getElementById('resName').textContent = r.fullName;
  document.getElementById('resContact').textContent = r.contact;
  document.getElementById('resSummary').textContent = r.summary;
  document.getElementById('resSkills').textContent = r.skills;
  document.getElementById('resEducation').textContent = r.education;

  const expContainer = document.getElementById('resExperience');
  expContainer.innerHTML = '';
  r.experience.forEach((item) => {
    const div = document.createElement('div');
    div.className = 'exp-block';
    div.innerHTML = `<strong>${item.role}</strong> <em>(${item.duration})</em><ul>${item.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>`;
    expContainer.appendChild(div);
  });

  document.getElementById('rewrittenSection').classList.remove('hidden');
  document.getElementById('rewrittenSection').scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('downloadBtn').addEventListener('click', () => window.print());