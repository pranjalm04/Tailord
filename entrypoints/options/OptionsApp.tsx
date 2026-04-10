import { useCallback, useEffect, useState } from 'react';
import { sendBackground } from '@/lib/messaging';

export default function OptionsApp() {
  const [llmApiKey, setLlmApiKey] = useState('');
  const [llmBaseUrl, setLlmBaseUrl] = useState('https://openrouter.ai/api/v1');
  const [llmModel, setLlmModel] = useState('openai/gpt-4o-mini');
  const [pdfUrl, setPdfUrl] = useState('http://localhost:8080');
  const [status, setStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const res = await sendBackground({ type: 'storage.get' });
    if (!res.ok) {
      setStatus('err');
      setMsg(res.error);
      return;
    }
    if (res.body.kind !== 'storage') return;
    setLlmApiKey(res.body.data.openaiApiKey);
    setLlmBaseUrl(res.body.data.llmBaseUrl);
    setLlmModel(res.body.data.llmModel);
    setPdfUrl(res.body.data.pdfServiceBaseUrl);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setStatus('idle');
    setMsg('');
    const res = await sendBackground({
      type: 'storage.patch',
      payload: {
        openaiApiKey: llmApiKey.trim(),
        llmBaseUrl: llmBaseUrl.trim().replace(/\/$/, ''),
        llmModel: llmModel.trim(),
        pdfServiceBaseUrl: pdfUrl.replace(/\/$/, ''),
      },
    });
    if (!res.ok) {
      setStatus('err');
      setMsg(res.error);
      return;
    }
    setStatus('ok');
    setMsg('Saved.');
  }

  return (
    <>
      <h1>Resume Tailor — Options</h1>
      <p className="hint">
        Keys stay in chrome.storage.local on this machine only. Never commit real keys.
      </p>

      <label htmlFor="llm-api-key">LLM API key (OpenRouter/OpenAI)</label>
      <input
        id="llm-api-key"
        type="password"
        autoComplete="off"
        value={llmApiKey}
        onChange={(e) => setLlmApiKey(e.target.value)}
        placeholder="sk-..."
      />
      <p className="hint">
        For OpenRouter use your key and set base URL to https://openrouter.ai/api/v1.
      </p>

      <label htmlFor="llm-base-url">LLM base URL</label>
      <input
        id="llm-base-url"
        type="url"
        value={llmBaseUrl}
        onChange={(e) => setLlmBaseUrl(e.target.value)}
        placeholder="https://openrouter.ai/api/v1"
      />

      <label htmlFor="llm-model">LLM model ID</label>
      <input
        id="llm-model"
        type="text"
        value={llmModel}
        onChange={(e) => setLlmModel(e.target.value)}
        placeholder="openai/gpt-4o-mini"
      />

      <label htmlFor="pdf-url">PDF service base URL</label>
      <input
        id="pdf-url"
        type="url"
        value={pdfUrl}
        onChange={(e) => setPdfUrl(e.target.value)}
        placeholder="http://localhost:8080"
      />
      <p className="hint">
        Run the Docker pdfLaTeX service (POST /generate-pdf) and paste its origin here.
      </p>

      <button type="button" onClick={() => void save()}>
        Save
      </button>
      {msg ? (
        <div className={`status ${status === 'ok' ? 'ok' : 'err'}`}>{msg}</div>
      ) : null}
    </>
  );
}
