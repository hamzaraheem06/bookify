// Upload a PDF — by clicking to browse OR by dragging a file onto the dropzone.
// On success the backend parses it and we go to the book page.
import { DragEvent, FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UploadCloud, FileText } from 'lucide-react';
import { uploadBook } from '../api';

export function UploadPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Shared validation used by both the file picker and drag-and-drop.
  const chooseFile = (f: File | null | undefined) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.pdf')) {
      setError('Please choose a PDF file.');
      return;
    }
    setError('');
    setFile(f);
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    chooseFile(e.dataTransfer.files?.[0]);
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const book = await uploadBook(file);
      navigate(`/books/${book.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Link to="/library" className="text-sm text-ink/50 hover:underline">← Back to library</Link>
      <p className="eyebrow mt-4 text-ink/40">Add your book</p>
      <h1 className="mt-1 font-display text-4xl font-medium text-ink">Create your next audiobook.</h1>
      <p className="mt-1 text-ink/60">
        Start with a PDF. We'll organize the chapters before narration begins.
      </p>

      <form className="card mt-7 p-6" onSubmit={onSubmit}>
        <label
          htmlFor="pdf"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-12 text-center transition ${
            dragging ? 'border-amber-600 bg-amber-50' : 'border-ink/20 bg-cream/50 hover:border-amber-500'
          }`}
        >
          <UploadCloud size={34} className="text-amber-600" aria-hidden="true" />
          <span className="font-display text-xl font-medium text-ink">
            {dragging ? 'Drop to upload' : 'Drop your PDF here'}
          </span>
          <span className="text-sm text-ink/50">or browse files from your device · max 25 MB</span>
          <input
            id="pdf"
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => chooseFile(e.target.files?.[0])}
          />
        </label>

        <p className="mt-3 text-center text-xs text-ink/45">
          Your file stays private and is only used to create your audiobook.
        </p>

        {file && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-cream px-3 py-2.5 text-sm">
            <FileText size={16} aria-hidden="true" />
            <span className="truncate">{file.name}</span>
            <span className="ml-auto text-ink/50">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
          </div>
        )}

        {error && <p className="mt-3 text-sm text-clay" role="alert">{error}</p>}

        <button className="btn-primary mt-5 w-full" disabled={!file || busy}>
          {busy ? 'Uploading & reading…' : 'Upload and process'}
        </button>
      </form>
    </div>
  );
}