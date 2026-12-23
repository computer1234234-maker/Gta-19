import { useState, useRef, type FormEvent } from 'react';
import { X, Search, MapPin, Image as ImageIcon, Mic, Loader2 } from 'lucide-react';
import type { CatalogItem } from '../shared/catalog';

interface SearchResultItem extends CatalogItem {
  similarity: number;
  matchPercent: number;
}

interface ScannerModalProps {
  onClose: () => void;
  onSetWaypoint: (item: CatalogItem) => void;
}

const EXAMPLE_QUERIES = [
  'быстрая спортивная машина для дрифта',
  'где починить машину и сбросить полицию',
  'тяжёлый грузовик в промзоне',
  'центральный парк и фонтан',
];

const TYPE_FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Все' },
  { key: 'vehicle', label: 'Авто' },
  { key: 'location', label: 'Районы' },
];

const TYPE_LABEL: Record<CatalogItem['type'], string> = {
  vehicle: 'Автомобиль',
  mission: 'Миссия',
  location: 'Локация',
  radio: 'Озвучка',
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      resolve(res);
    };
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

export function ScannerModal({
  onClose,
  onSetWaypoint,
}: ScannerModalProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [imageFile, setImageFile] = useState<{ name: string; mime: string; data: string } | null>(null);
  const [audioFile, setAudioFile] = useState<{ name: string; mime: string; data: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResultItem[] | null>(null);

  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  async function runSearch(overrideQuery?: string, overrideFilter?: string) {
    const q = (overrideQuery ?? query).trim();
    const filter = overrideFilter ?? typeFilter;
    if (!q && !imageFile && !audioFile) {
      setError('Введите текст запроса или прикрепите изображение/аудио.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/search/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          typeFilter: filter,
          imageBase64: imageFile?.data || undefined,
          imageMimeType: imageFile?.mime || undefined,
          audioBase64: audioFile?.data || undefined,
          audioMimeType: audioFile?.mime || undefined,
          limit: 8,
        }),
      });
      const data = (await resp.json()) as { results?: SearchResultItem[]; error?: string };
      if (!resp.ok) {
        throw new Error(data.error || `Ошибка сервера (${resp.status})`);
      }
      setResults(data.results ?? []);
    } catch (err) {
      setResults(null);
      setError(err instanceof Error ? err.message : 'Не удалось выполнить поиск.');
    } finally {
      setLoading(false);
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runSearch();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070a0e]/82"
      role="dialog"
      aria-modal="true"
      aria-label="Семантический сканер Сектора III"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col hud-panel border-[#e5a93c]/40">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#f2eee4]/12">
          <div>
            <h2 className="font-display text-2xl tracking-wide text-[#e5a93c] uppercase leading-none">
              Сканер города
            </h2>
            <p className="text-xs text-[#f2eee4]/65 mt-1">
              Умный поиск машин, сервисов и районов по смыслу, фото или аудио
            </p>
          </div>
          <button
            type="button"
            aria-label="Закрыть сканер"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center border border-[#f2eee4]/20 text-[#f2eee4] hover:border-[#e5a93c] hover:text-[#e5a93c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search form */}
        <form onSubmit={handleSubmit} className="px-5 py-4 border-b border-[#f2eee4]/10 space-y-3">
          <div className="flex gap-2">
            <label htmlFor="scanner-query" className="sr-only">
              Поисковый запрос
            </label>
            <input
              id="scanner-query"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Например: быстрая машина у порта или ремонт…"
              className="flex-1 bg-[#0b0e14] border border-[#f2eee4]/22 px-3.5 py-2.5 text-sm text-[#f2eee4] placeholder:text-[#f2eee4]/40 focus:outline-none focus:border-[#e5a93c]"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 bg-[#e5a93c] text-[#0e1116] font-display tracking-wider font-bold text-sm hover:bg-[#f0ba54] disabled:opacity-60 flex items-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Найти
            </button>
          </div>

          {/* Filter tabs + multimodal attachments */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-[#0b0e14] p-1 border border-[#f2eee4]/10">
              {TYPE_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setTypeFilter(f.key);
                    if (results) runSearch(query, f.key);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === f.key
                      ? 'bg-[#e5a93c] text-[#0e1116]'
                      : 'text-[#f2eee4]/70 hover:text-[#f2eee4]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={imgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const data = await fileToBase64(f);
                  setImageFile({ name: f.name, mime: f.type || 'image/png', data });
                }}
              />
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className={`px-2.5 py-1.5 text-xs border flex items-center gap-1.5 cursor-pointer ${
                  imageFile
                    ? 'border-[#38bdf8] text-[#38bdf8] bg-[#10202e]'
                    : 'border-[#f2eee4]/20 text-[#f2eee4]/75 hover:border-[#e5a93c]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                {imageFile ? 'Фото готово' : 'Фото'}
              </button>

              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const data = await fileToBase64(f);
                  setAudioFile({ name: f.name, mime: f.type || 'audio/mpeg', data });
                }}
              />
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className={`px-2.5 py-1.5 text-xs border flex items-center gap-1.5 cursor-pointer ${
                  audioFile
                    ? 'border-[#38bdf8] text-[#38bdf8] bg-[#10202e]'
                    : 'border-[#f2eee4]/20 text-[#f2eee4]/75 hover:border-[#e5a93c]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                {audioFile ? 'Аудио готово' : 'Аудио'}
              </button>
            </div>
          </div>

          {/* Quick query suggestions */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {EXAMPLE_QUERIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuery(q);
                  runSearch(q);
                }}
                className="text-[11px] text-[#f2eee4]/70 hover:text-[#e5a93c] border border-[#f2eee4]/15 hover:border-[#e5a93c]/50 px-2 py-1 cursor-pointer transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </form>

        {/* Results */}
        <div className="flex-1 overflow-y-auto scanner-scroll px-5 py-4 space-y-2.5 min-h-[200px]">
          {error && (
            <div className="border border-[#ef4444]/50 bg-[#2a1215] px-4 py-3 text-sm text-[#fca5a5]">
              {error}
            </div>
          )}

          {!loading && !error && results === null && (
            <div className="text-center py-10 text-sm text-[#f2eee4]/55">
              Опишите, что ищете в Секторе III — сканер подберёт ближайшие по смыслу машины, сервисы и районы.
            </div>
          )}

          {!loading && results && results.length === 0 && (
            <div className="text-center py-10 text-sm text-[#f2eee4]/55">
              По этому фильтру ничего не найдено.
            </div>
          )}

          {results &&
            results.map((item) => (
              <div
                key={item.id}
                className="bg-[#0b0e14]/90 border border-[#f2eee4]/14 px-4 py-3 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-[#f2eee4]/55">
                      <span>{TYPE_LABEL[item.type]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.subtitle}</span>
                    </div>
                    <h3 className="font-display text-lg text-[#f2eee4] tracking-wide mt-0.5">
                      {item.title}
                    </h3>
                  </div>
                  <div className="font-mono text-sm font-bold text-[#e5a93c] tabular-nums shrink-0">
                    {item.matchPercent}%
                  </div>
                </div>

                <p className="text-xs text-[#f2eee4]/75 leading-relaxed">{item.description}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSetWaypoint(item);
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-semibold border border-[#38bdf8]/50 text-[#38bdf8] hover:bg-[#102434] flex items-center gap-1.5 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Метка на карте
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
