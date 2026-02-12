"use client";
import React, { useState, ChangeEvent, FormEvent } from 'react';
import { 
  FileText, 
  Send, 
  Copy, 
  Check, 
  Terminal, 
  Cpu, 
  Github,
  Eye,
  Edit3,
  Loader2,
  Link as LinkIcon
} from 'lucide-react';

// --- Types & Interfaces ---
interface FormData {
  githubUrl: string;
}

type ViewMode = 'edit' | 'preview';

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

// --- API Configuration ---
const apiKey = process.env.NEXT_PUBLIC_GEMINI_API;
const GEN_URL: string = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

// --- Helper for Basic Markdown Parsing ---
const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  const rendered: React.ReactNode[] = [];
  let currentTable: string[][] = [];
  let isInTable = false;
  let isInCodeBlock = false;
  let currentCodeBlock: string[] = [];

  const parseInline = (text: string) => {
    // We'll use a single-pass regex approach to avoid "double-processing"
    // or splitting tokens into separate lines.
    const tokenRegex = /(!\[[^\]]*\]\([^)]+\))|(\[[^\]]+\]\([^)]+\))|(\*\*[^*]+\*\*)/g;
    
    let parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match;

    while ((match = tokenRegex.exec(text)) !== null) {
      // Add text before the match
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }

      const [fullMatch, imgToken, linkToken, boldToken] = match;

      if (imgToken) {
        const m = /!\[([^\]]*)\]\(([^)]+)\)/.exec(imgToken);
        if (m) parts.push(<img key={`img-${match.index}`} src={m[2]} alt={m[1]} className="inline-block mr-1 my-1" />);
      } else if (linkToken) {
        const m = /\[([^\]]+)\]\(([^)]+)\)/.exec(linkToken);
        if (m) parts.push(<a key={`link-${match.index}`} href={m[2]} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline mx-1">{m[1]}</a>);
      } else if (boldToken) {
        const m = /\*\*([^*]+)\*\*/.exec(boldToken);
        if (m) parts.push(<strong key={`bold-${match.index}`} className="font-bold text-white">{m[1]}</strong>);
      }

      lastIndex = tokenRegex.lastIndex;
    }

    // Add remaining text
    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts.length > 0 ? parts : [text];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Handle Code Blocks
    if (line.trim().startsWith('```')) {
      if (!isInCodeBlock) {
        isInCodeBlock = true;
        currentCodeBlock = [];
        continue;
      } else {
        const codeContent = currentCodeBlock.join('\n');
        rendered.push(
          <pre key={`code-${i}`} className="bg-neutral-900 p-4 rounded-xl border border-neutral-800 my-4 text-indigo-300 font-mono text-sm overflow-x-auto leading-relaxed whitespace-pre custom-scrollbar">
            {codeContent}
          </pre>
        );
        isInCodeBlock = false;
        continue;
      }
    }

    if (isInCodeBlock) {
      currentCodeBlock.push(line);
      continue;
    }

    // Table handling
    if (line.trim().startsWith('|') && line.includes('|')) {
      const cells = line.split('|').map(c => c.trim()).filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
      if (cells.every(c => c.match(/^[ :-]+$/))) {
        isInTable = true;
        continue;
      }
      currentTable.push(cells);
      isInTable = true;
      continue;
    } else {
      if (isInTable && currentTable.length > 0) {
        rendered.push(
          <div key={`table-wrapper-${i}`} className="overflow-x-auto my-6 custom-scrollbar">
            <table className="w-full border-collapse text-sm border border-neutral-800">
              <thead>
                <tr className="bg-neutral-900">
                  {currentTable[0].map((cell, idx) => (
                    <th key={`th-${idx}`} className="border border-neutral-800 p-2 text-left font-bold text-white">{parseInline(cell)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {currentTable.slice(1).map((row, rIdx) => (
                  <tr key={`tr-${rIdx}`} className="hover:bg-neutral-900/50 transition-colors">
                    {row.map((cell, cIdx) => (
                      <td key={`td-${cIdx}`} className="border border-neutral-800 p-2 text-neutral-400">{parseInline(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        currentTable = [];
        isInTable = false;
      }

      if (line.trim() === '') {
        rendered.push(<div key={`empty-${i}`} className="h-4"></div>);
      } else if (line.startsWith('# ')) {
        rendered.push(<h1 key={`h1-${i}`} className="text-3xl font-bold border-b border-neutral-800 pb-2 mt-8 mb-4 text-white">{parseInline(line.slice(2))}</h1>);
      } else if (line.startsWith('## ')) {
        rendered.push(<h2 key={`h2-${i}`} className="text-2xl font-bold mt-6 mb-3 text-neutral-100">{parseInline(line.slice(3))}</h2>);
      } else if (line.startsWith('### ')) {
        rendered.push(<h3 key={`h3-${i}`} className="text-xl font-bold mt-4 mb-2 text-neutral-200">{parseInline(line.slice(4))}</h3>);
      } else if (line.startsWith('---')) {
        rendered.push(<hr key={`hr-${i}`} className="border-neutral-800 my-8" />);
      } else if (line.startsWith('- ') || line.startsWith('* ') || /^\d+\.\s/.test(line)) {
        const content = line.replace(/^[-*] |^\d+\.\s/, '');
        rendered.push(<li key={`li-${i}`} className="ml-4 mb-1 text-neutral-400 list-disc">{parseInline(content)}</li>);
      } else {
        rendered.push(<p key={`p-${i}`} className="text-neutral-400 leading-relaxed mb-2">{parseInline(line)}</p>);
      }
    }
  }

  return <div className="prose prose-invert prose-indigo max-w-none">{rendered}</div>;
};

const App: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [view, setView] = useState<ViewMode>('edit');
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>({
    githubUrl: '',
  });
  const [readmeContent, setReadmeContent] = useState<string>('');

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>): void => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const copyToClipboard = (): void => {
    if (!readmeContent) return;
    const textArea = document.createElement("textarea");
    textArea.value = readmeContent;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed', err);
    } finally {
      document.body.removeChild(textArea);
    }
  };

  const generateReadme = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const systemPrompt = `You are an expert technical writer. Generate a professional README.md. 
    Always include badges, tables for features, and clear sections. Use emojis where appropriate.`;

    const userQuery = `Generate a high-quality README.md for the GitHub repo: ${formData.githubUrl}. 
    Focus on creating a beautiful overview with badges, feature tables, installation steps, and a file structure diagram.`;

    try {
      let retries = 0;
      const backoff = [1000, 2000, 4000, 8000, 16000];

      const callApi = async (): Promise<string | undefined> => {
        const response = await fetch(GEN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: userQuery }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] }
          })
        });
        if (!response.ok) throw new Error('API Error');
        const result: GeminiResponse = await response.json();
        return result.candidates?.[0]?.content?.parts?.[0]?.text;
      };

      const executeWithRetry = async (): Promise<string | undefined> => {
        try { return await callApi(); } catch (err) {
          if (retries < 5) {
            await new Promise(res => setTimeout(res, backoff[retries]));
            retries++;
            return executeWithRetry();
          }
          throw err;
        }
      };

      const result = await executeWithRetry();
      if (result) {
        setReadmeContent(result);
        setView('preview');
      }
    } catch (err) {
      setError("Failed to generate README.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 font-sans p-4 md:p-8">

      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-8 md:mb-12 text-white">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <FileText className="text-white w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Readme<span className="text-indigo-500 underline decoration-indigo-500/30">AI</span>
            </h1>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-sm text-neutral-400">
            <span className="flex items-center gap-1"><Github size={16} /> Open Source</span>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-6 backdrop-blur-sm">
              <h2 className="text-lg font-semibold mb-6 flex items-center gap-2 text-white">
                <Github size={18} className="text-indigo-400" />
                Repository URL
              </h2>
              <form onSubmit={generateReadme} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1.5 uppercase tracking-wider">
                    GitHub Repo URL
                  </label>
                  <div className="relative">
                    <LinkIcon className="absolute left-4 top-3.5 text-neutral-700 w-4 h-4" />
                    <input
                      name="githubUrl"
                      value={formData.githubUrl}
                      onChange={handleInputChange}
                      placeholder="[https://github.com/user/repo](https://github.com/user/repo)"
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-sm placeholder:text-neutral-700 text-white"
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-neutral-800 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 mt-4 shadow-lg shadow-indigo-500/10"
                >
                  {loading ? (
                    <><Loader2 className="animate-spin w-5 h-5" /> Generating...</>
                  ) : (
                    <><Send size={18} /> Draft README</>
                  )}
                </button>
              </form>
              {error && <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-lg text-center">{error}</div>}
            </div>
            <div className="bg-neutral-900/30 border border-neutral-800 rounded-2xl p-4 text-sm text-neutral-500 flex items-center gap-3">
              <Terminal size={16} />
              <p>Enter a URL to generate documentation based on the repo.</p>
            </div>
              <p className='px-4 text-sm text-neutral-500'>AI can make mistakes. Check important info.</p>
          </div>

          <div className="lg:col-span-8">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl h-[calc(100vh-180px)] min-h-125 flex flex-col shadow-2xl overflow-hidden">
              <div className="p-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/50">
                <div className="flex bg-neutral-950 p-1 rounded-lg border border-neutral-800">
                  <button
                    onClick={() => setView('edit')}
                    className={`px-4 py-1.5 text-sm rounded-md transition-all flex items-center gap-2 ${view === 'edit' ? 'bg-neutral-800 text-white shadow-sm' : 'text-neutral-500 hover:text-neutral-300'}`}
                  >
                    <Edit3 size={14} /> Raw Markdown
                  </button>
                  <button
                    onClick={() => setView('preview')}
                    className={`px-4 py-1.5 text-sm rounded-md transition-all flex items-center gap-2 ${view === 'preview' ? 'bg-neutral-800 text-white shadow-sm' : 'text-neutral-500 hover:text-neutral-300'}`}
                  >
                    <Eye size={14} /> Preview
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={copyToClipboard}
                    disabled={!readmeContent}
                    title={copied ? "Copied!" : "Copy to Clipboard"}
                    className={`flex items-center justify-center w-10 h-10 rounded-lg transition-all ${
                      copied ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 disabled:cursor-not-allowed'
                    }`}
                  >
                    {copied ? <Check size={18} /> : <Copy size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto bg-neutral-950/30 custom-scrollbar">
                {!readmeContent && !loading ? (
                  <div className="h-full flex flex-col items-center justify-center text-neutral-600 p-8 text-center">
                    <div className="bg-neutral-900 w-16 h-16 rounded-full flex items-center justify-center mb-4"><Cpu size={32} /></div>
                    <h3 className="text-lg font-medium text-neutral-400 mb-2">Ready to Build?</h3>
                    <p className="max-w-xs text-sm">Provide a GitHub URL and hit "Draft README" to start.</p>
                  </div>
                ) : loading ? (
                  <div className="h-full flex flex-col items-center justify-center text-neutral-400 gap-4">
                    <Loader2 className="animate-spin text-indigo-500" size={40} />
                    <p className="animate-pulse text-sm">AI is drafting your project documentation...</p>
                  </div>
                ) : (
                  <div className="p-6 md:p-10 h-full">
                    {view === 'edit' ? (
                      <textarea
                        value={readmeContent}
                        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setReadmeContent(e.target.value)}
                        className="w-full h-full min-h-125 bg-transparent border-none focus:ring-0 text-neutral-300 font-mono text-sm resize-none leading-relaxed custom-scrollbar"
                      />
                    ) : (
                      <MarkdownRenderer content={readmeContent} />
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;