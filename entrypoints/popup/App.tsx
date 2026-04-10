import { useCallback, useEffect, useState } from 'react';
import { extractTextFromPdf } from '@/lib/extractPdfText';
import { sendBackground } from '@/lib/messaging';
import { base64ToArrayBuffer } from '@/services/pdfApi';
import type { ResumeTailorStorageV1 } from '@/storage/schema';
import './style.css';

type JobUiState = 'unknown' | 'yes' | 'no';
type ResumeSourceKind = ResumeTailorStorageV1['baseResumeSourceKind'];

export default function App() {
  const [storage, setStorage] = useState<ResumeTailorStorageV1 | null>(null);
  const [resumeSourceKind, setResumeSourceKind] =
    useState<ResumeSourceKind>('text');
  const [baseResume, setBaseResume] = useState('');
  const [rules, setRules] = useState('');
  const [log, setLog] = useState('');
  const [busy, setBusy] = useState(false);
  const [jobState, setJobState] = useState<JobUiState>('unknown');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  const appendLog = useCallback((line: string) => {
    setLog((prev) => (prev ? `${prev}\n${line}` : line));
  }, []);

  const refreshStorage = useCallback(async () => {
    const res = await sendBackground({ type: 'storage.get' });
    if (!res.ok) {
      appendLog(`Storage error: ${res.error}`);
      return;
    }
    if (res.body.kind !== 'storage') return;
    setStorage(res.body.data);
    setBaseResume(res.body.data.baseResumeText);
    setResumeSourceKind(res.body.data.baseResumeSourceKind);
    setRules(res.body.data.rulesText);
    const last = res.body.data.lastJobDetection;
    if (last) {
      setJobState(last.isJobDescription ? 'yes' : 'no');
    } else {
      setJobState('unknown');
    }
  }, [appendLog]);

  useEffect(() => {
    void refreshStorage();
  }, [refreshStorage]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  async function persistResumeAndRules() {
    await sendBackground({
      type: 'storage.patch',
      payload: {
        baseResumeText: baseResume,
        rulesText: rules,
        baseResumeSourceKind: resumeSourceKind,
      },
    });
    await refreshStorage();
  }

  async function runDetect() {
    setBusy(true);
    appendLog('Detecting job description…');
    const res = await sendBackground({ type: 'pipeline.detect' });
    setBusy(false);
    if (!res.ok) {
      appendLog(`Detect failed: ${res.error}`);
      return;
    }
    if (res.body.kind !== 'detect') return;
    setJobState(res.body.data.isJobDescription ? 'yes' : 'no');
    appendLog(
      `Detect: ${res.body.data.isJobDescription ? 'yes' : 'no'} (confidence ${res.body.data.confidence.toFixed(2)})`,
    );
    await refreshStorage();
  }

  async function runScore() {
    setBusy(true);
    appendLog('Scoring…');
    await persistResumeAndRules();
    const res = await sendBackground({ type: 'pipeline.score' });
    setBusy(false);
    if (!res.ok) {
      appendLog(`Score failed: ${res.error}`);
      return;
    }
    if (res.body.kind !== 'score') return;
    appendLog(`Score: ${res.body.data.score}/100`);
    appendLog(
      `Suggestions: ${res.body.data.suggestions.slice(0, 3).join('; ') || '(none)'}`,
    );
  }

  async function runTailor() {
    setBusy(true);
    appendLog('Tailoring…');
    await persistResumeAndRules();
    const res = await sendBackground({ type: 'pipeline.tailor' });
    setBusy(false);
    if (!res.ok) {
      appendLog(`Tailor failed: ${res.error}`);
      return;
    }
    if (res.body.kind !== 'tailor') return;
    appendLog(`Tailored (${res.body.data.tailoredResumeText.length} chars).`);
    await refreshStorage();
  }

  async function runLatex() {
    setBusy(true);
    appendLog('Generating LaTeX…');
    const res = await sendBackground({ type: 'pipeline.latex' });
    setBusy(false);
    if (!res.ok) {
      appendLog(`LaTeX failed: ${res.error}`);
      return;
    }
    if (res.body.kind !== 'latex') return;
    appendLog(`LaTeX: ${res.body.data.latex.length} chars.`);
    await refreshStorage();
  }

  async function runPdf() {
    setBusy(true);
    appendLog('Compiling PDF…');
    const res = await sendBackground({ type: 'pipeline.pdf' });
    setBusy(false);
    if (!res.ok) {
      appendLog(`PDF failed: ${res.error}`);
      return;
    }
    if (res.body.kind !== 'pdf') return;
    const buf = base64ToArrayBuffer(res.body.base64);
    const blob = new Blob([buf], { type: 'application/pdf' });
    setPdfUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });
    appendLog('PDF ready.');
  }

  async function onPickResume(f: File | null) {
    if (!f) return;
    const name = f.name.toLowerCase();
    const isPdf =
      f.type === 'application/pdf' ||
      name.endsWith('.pdf');

    if (isPdf) {
      setBusy(true);
      appendLog('Extracting text from PDF…');
      try {
        const buf = await f.arrayBuffer();
        const text = await extractTextFromPdf(buf);
        if (!text.trim()) {
          appendLog('PDF contained no extractable text (try a text-based PDF).');
        } else {
          appendLog(`Loaded PDF resume (${text.length} chars).`);
        }
        setBaseResume(text);
        setResumeSourceKind('pdfExtracted');
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        appendLog(`PDF failed: ${msg}`);
      } finally {
        setBusy(false);
      }
      return;
    }

    const t = await f.text();
    setBaseResume(t);
    setResumeSourceKind(name.endsWith('.tex') ? 'latex' : 'text');
  }

  function onPickRules(f: File | null) {
    if (!f) return;
    void f.text().then((t) => setRules(t));
  }

  const indicator =
    jobState === 'yes'
      ? { label: 'Job-like page', className: 'badge job-yes' }
      : jobState === 'no'
        ? { label: 'Not detected', className: 'badge job-no' }
        : { label: 'Unknown', className: 'badge job-unknown' };

  return (
    <div className="popup-root">
      <header className="popup-header">
        <h1>Resume Tailor</h1>
        <button
          type="button"
          className="linkish"
          onClick={() => browser.runtime.openOptionsPage()}
        >
          Options
        </button>
      </header>

      <p className={`badge-wrap ${indicator.className}`}>{indicator.label}</p>

      <label className="lbl">
        Base resume (.pdf / .txt / .tex){' '}
        <span className="hint-inline">({resumeSourceKind})</span>
      </label>
      <input
        type="file"
        accept=".pdf,.txt,.tex,.md,application/pdf,text/plain"
        onChange={(e) => void onPickResume(e.target.files?.[0] ?? null)}
      />
      <textarea
        className="ta"
        value={baseResume}
        onChange={(e) => {
          setBaseResume(e.target.value);
          setResumeSourceKind('text');
        }}
        placeholder="Paste resume or load a file"
        rows={5}
      />

      <label className="lbl">Rules (.md / .txt)</label>
      <input
        type="file"
        accept=".txt,.md,text/plain"
        onChange={(e) => onPickRules(e.target.files?.[0] ?? null)}
      />
      <textarea
        className="ta small"
        value={rules}
        onChange={(e) => setRules(e.target.value)}
        placeholder="Optional rules"
        rows={3}
      />

      <div className="btn-row">
        <button type="button" disabled={busy} onClick={() => void runDetect()}>
          Detect
        </button>
        <button type="button" disabled={busy} onClick={() => void runScore()}>
          Score
        </button>
        <button type="button" disabled={busy} onClick={() => void runTailor()}>
          Tailor
        </button>
        <button type="button" disabled={busy} onClick={() => void runLatex()}>
          LaTeX
        </button>
        <button type="button" disabled={busy} onClick={() => void runPdf()}>
          PDF
        </button>
      </div>

      {pdfUrl ? (
        <div className="pdf-box">
          <iframe title="pdf-preview" src={pdfUrl} className="pdf-frame" />
          <a className="dl" href={pdfUrl} download="resume-tailor.pdf">
            Download PDF
          </a>
        </div>
      ) : null}

      <pre className="log">{log}</pre>

      {storage?.lastTailoredText ? (
        <details className="details">
          <summary>Last tailored text</summary>
          <pre className="pre-wrap">{storage.lastTailoredText}</pre>
        </details>
      ) : null}
    </div>
  );
}
