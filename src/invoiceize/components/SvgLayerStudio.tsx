import type { ChangeEvent } from 'react';
import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  Save,
  Trash2,
  Type as TypeIcon,
  Upload,
  Wand2,
} from 'lucide-react';
import type { SavedSvgAsset } from '../types';
import { STARTER_SVG_TEMPLATES } from '../data/presets';
import { triggerFileDownload } from '../lib/exportHtml';
import { FIELD_LIMITS, generateSafeId, sanitizeHexColor, sanitizeSvgMarkup } from '../lib/validation';

interface SvgLayerStudioProps {
  currentLogo: string;
  businessName: string;
  accentColor: string;
  savedAssets: SavedSvgAsset[];
  isSignedIn: boolean;
  onApplyToInvoice: (svgMarkup: string) => void;
  onSaveAsset: (asset: { id?: string; name: string; prompt: string; svgMarkup: string }) => Promise<void>;
  onDeleteAsset: (assetId: string) => Promise<void>;
}

interface ParsedLayer {
  index: number;
  label: string;
  visible: boolean;
  primaryFill: string | null;
  primaryStroke: string | null;
  childCount: number;
}

interface ParsedTextNode {
  index: number;
  text: string;
  fill: string | null;
}

const STYLE_OPTIONS = [
  'Minimal editorial wordmark',
  'Geometric monogram emblem',
  'Circular stamp seal',
  'Architectural line mark',
];

function normalizeToHex(color: string | null): string | null {
  if (!color) return null;
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

function parseSvgDocument(svgMarkup: string): XMLDocument | null {
  const clean = sanitizeSvgMarkup(svgMarkup);
  if (!clean || !clean.includes('<svg')) return null;
  const parser = new DOMParser();
  const doc = parser.parseFromString(clean, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return null;
  const svg = doc.documentElement;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') return null;
  if (!svg.getAttribute('xmlns')) {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  return doc;
}

function serializeSvgDocument(doc: XMLDocument): string {
  const serializer = new XMLSerializer();
  return sanitizeSvgMarkup(serializer.serializeToString(doc.documentElement));
}

function getDirectGroupLayers(svgEl: Element): Element[] {
  return Array.from(svgEl.children).filter((child) => child.tagName.toLowerCase() === 'g');
}

function findFirstPaint(el: Element, attr: 'fill' | 'stroke'): string | null {
  const own = normalizeToHex(el.getAttribute(attr));
  if (own) return own;
  const descendants = el.querySelectorAll('*');
  for (const node of Array.from(descendants)) {
    const val = normalizeToHex(node.getAttribute(attr));
    if (val) return val;
  }
  return null;
}

function replacePaintInLayer(el: Element, attr: 'fill' | 'stroke', nextHex: string): void {
  const oldHex = findFirstPaint(el, attr);
  const targets = [el, ...Array.from(el.querySelectorAll('*'))];
  let replacedAny = false;
  for (const node of targets) {
    const current = node.getAttribute(attr);
    const normalized = normalizeToHex(current);
    if (oldHex && normalized === oldHex) {
      node.setAttribute(attr, nextHex);
      replacedAny = true;
    }
  }
  if (!replacedAny) {
    el.setAttribute(attr, nextHex);
  }
}

export function SvgLayerStudio({
  currentLogo,
  businessName,
  accentColor,
  savedAssets,
  isSignedIn,
  onApplyToInvoice,
  onSaveAsset,
  onDeleteAsset,
}: SvgLayerStudioProps) {
  const initialSvg = useMemo(() => {
    if (currentLogo && currentLogo.includes('<svg')) {
      return sanitizeSvgMarkup(currentLogo);
    }
    return sanitizeSvgMarkup(STARTER_SVG_TEMPLATES[0].build(businessName, sanitizeHexColor(accentColor)));
  }, [accentColor, businessName, currentLogo]);

  const [svgMarkup, setSvgMarkup] = useState<string>(initialSvg);
  const [assetId, setAssetId] = useState<string | undefined>(undefined);
  const [assetName, setAssetName] = useState<string>(
    `${(businessName || 'Brand').slice(0, 28)} Mark`
  );
  const [prompt, setPrompt] = useState<string>('');
  const [assetStyle, setAssetStyle] = useState<string>(STYLE_OPTIONS[0]);
  const [quality, setQuality] = useState<'MEDIUM' | 'HIGH'>('MEDIUM');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'layers' | 'text'>('layers');
  const [darkMat, setDarkMat] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { layers, textNodes } = useMemo(() => {
    const doc = parseSvgDocument(svgMarkup);
    if (!doc) return { layers: [] as ParsedLayer[], textNodes: [] as ParsedTextNode[] };
    const groups = getDirectGroupLayers(doc.documentElement);
    const parsedLayers: ParsedLayer[] = groups.map((g, index) => {
      const rawLabel =
        g.getAttribute('id') ||
        g.getAttribute('data-name') ||
        g.getAttribute('aria-label') ||
        `Layer ${index + 1}`;
      const visible = g.getAttribute('display') !== 'none' && g.getAttribute('visibility') !== 'hidden';
      return {
        index,
        label: rawLabel.replace(/[-_]+/g, ' '),
        visible,
        primaryFill: findFirstPaint(g, 'fill'),
        primaryStroke: findFirstPaint(g, 'stroke'),
        childCount: g.children.length,
      };
    });

    const texts = Array.from(doc.documentElement.querySelectorAll('text')).map((t, index) => ({
      index,
      text: t.textContent ?? '',
      fill: normalizeToHex(t.getAttribute('fill')),
    }));

    return { layers: parsedLayers, textNodes: texts };
  }, [svgMarkup]);

  const mutateSvg = (fn: (svgEl: Element, doc: XMLDocument) => void) => {
    const doc = parseSvgDocument(svgMarkup);
    if (!doc) return;
    fn(doc.documentElement, doc);
    setSvgMarkup(serializeSvgDocument(doc));
  };

  const toggleLayerVisibility = (layerIndex: number) => {
    mutateSvg((svgEl) => {
      const group = getDirectGroupLayers(svgEl)[layerIndex];
      if (!group) return;
      if (group.getAttribute('display') === 'none') {
        group.removeAttribute('display');
      } else {
        group.setAttribute('display', 'none');
      }
    });
  };

  const moveLayer = (layerIndex: number, direction: -1 | 1) => {
    mutateSvg((svgEl) => {
      const groups = getDirectGroupLayers(svgEl);
      const targetIndex = layerIndex + direction;
      if (targetIndex < 0 || targetIndex >= groups.length) return;
      const current = groups[layerIndex];
      const target = groups[targetIndex];
      if (direction === -1) {
        svgEl.insertBefore(current, target);
      } else {
        svgEl.insertBefore(target, current);
      }
    });
  };

  const recolorLayer = (layerIndex: number, attr: 'fill' | 'stroke', hex: string) => {
    const safeHex = sanitizeHexColor(hex);
    mutateSvg((svgEl) => {
      const group = getDirectGroupLayers(svgEl)[layerIndex];
      if (!group) return;
      replacePaintInLayer(group, attr, safeHex);
    });
  };

  const updateTextContent = (textIndex: number, nextValue: string) => {
    mutateSvg((svgEl) => {
      const node = svgEl.querySelectorAll('text')[textIndex];
      if (!node) return;
      node.textContent = nextValue.slice(0, 120);
    });
  };

  const updateTextColor = (textIndex: number, hex: string) => {
    const safeHex = sanitizeHexColor(hex);
    mutateSvg((svgEl) => {
      const node = svgEl.querySelectorAll('text')[textIndex];
      if (!node) return;
      node.setAttribute('fill', safeHex);
    });
  };

  const handleUploadSvg = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const clean = sanitizeSvgMarkup(raw);
      if (!clean || !clean.includes('<svg')) {
        setErrorMsg('Please select a valid .svg file under 65 KB.');
        return;
      }
      setSvgMarkup(clean);
      setAssetId(undefined);
      setAssetName(file.name.replace(/\.svg$/i, '').slice(0, FIELD_LIMITS.svgName));
    };
    reader.readAsText(file);
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    const trimmed = prompt.trim();
    if (!trimmed) {
      setErrorMsg('Describe the logo, stamp, or monogram you want to generate.');
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch('/api/layers/generate-svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          businessName,
          accentColor: sanitizeHexColor(accentColor),
          style: assetStyle,
          quality,
        }),
      });
      const payload = (await response.json()) as { svgMarkup?: string; error?: string };
      if (!response.ok || !payload.svgMarkup) {
        setErrorMsg(payload.error || 'Layered SVG generation could not complete.');
        return;
      }
      const clean = sanitizeSvgMarkup(payload.svgMarkup);
      if (!clean || !clean.includes('<svg')) {
        setErrorMsg('Returned graphic was empty after SVG sanitization.');
        return;
      }
      setSvgMarkup(clean);
      setAssetId(undefined);
      setAssetName(trimmed.slice(0, 40));
    } catch {
      setErrorMsg('Network error reaching the SVG generation endpoint.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    setErrorMsg(null);
    setSaving(true);
    try {
      const clean = sanitizeSvgMarkup(svgMarkup);
      const id = assetId ?? generateSafeId('svg');
      await onSaveAsset({
        id,
        name: assetName.trim() || 'Brand mark',
        prompt: prompt.trim(),
        svgMarkup: clean,
      });
      setAssetId(id);
      setSavedNotice(isSignedIn ? 'Saved to cloud' : 'Saved locally');
      window.setTimeout(() => setSavedNotice(null), 2400);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save SVG asset.');
    } finally {
      setSaving(false);
    }
  };

  const handleApply = () => {
    const clean = sanitizeSvgMarkup(svgMarkup);
    onApplyToInvoice(clean);
    setAppliedNotice(true);
    window.setTimeout(() => setAppliedNotice(false), 2000);
  };

  const handleExport = () => {
    const clean = sanitizeSvgMarkup(svgMarkup);
    const slug = (assetName || 'brand-mark').replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
    triggerFileDownload(clean, `${slug}.svg`, 'image/svg+xml;charset=utf-8');
  };

  const safeRenderMarkup = useMemo(() => sanitizeSvgMarkup(svgMarkup), [svgMarkup]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold tracking-tight text-[#202522] leading-tight text-balance">
            Editable Layered SVG Studio
          </h1>
          <p className="text-[13px] text-[#646c66] mt-1.5 max-w-2xl">
            Customize vector brandmarks and invoice logos layer by layer. Toggle group visibility, reorder stack depth, edit copy live, restyle fills and strokes, or export clean sanitized SVG files.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".svg,image/svg+xml"
            onChange={handleUploadSvg}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#e3e7e1] hover:border-[#b9c6be] text-xs font-medium text-[#2b332e] whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload SVG</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#e3e7e1] hover:border-[#b9c6be] text-xs font-medium text-[#2b332e] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .svg</span>
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#087b5a] hover:bg-[#066549] text-white text-xs font-semibold whitespace-nowrap"
          >
            {appliedNotice ? <Check className="w-3.5 h-3.5" /> : null}
            <span>{appliedNotice ? 'Applied to invoice' : 'Apply to invoice'}</span>
          </button>
        </div>
      </header>

      {/* Main split stage + inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-4">
          {/* Preview stage */}
          <div className="bg-white border border-[#e7e9e4] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                aria-label="SVG mark name"
                maxLength={FIELD_LIMITS.svgName}
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                className="text-sm font-semibold text-[#202522] bg-transparent border-b border-transparent focus:border-[#087b5a] outline-none px-0.5 py-0.5 min-w-[180px]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDarkMat((v) => !v)}
                  className="px-2.5 py-1 rounded-md border border-[#e3e7e1] text-[11px] font-medium text-[#525c55] hover:text-[#202522]"
                >
                  {darkMat ? 'Light backdrop' : 'Dark backdrop'}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#e5f1eb] hover:bg-[#d7eae0] text-[11px] font-semibold text-[#087b5a] disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving…' : savedNotice ?? (isSignedIn ? 'Save to cloud' : 'Save mark')}</span>
                </button>
              </div>
            </div>

            <div
              className={`svg-studio-stage h-64 sm:h-72 rounded-lg border border-[#e7e9e4] flex items-center justify-center p-8 transition-colors ${
                darkMat ? 'bg-[#202522]' : 'bg-[#f8f8f4]'
              }`}
              dangerouslySetInnerHTML={{ __html: safeRenderMarkup }}
            />
          </div>

          {/* Starter multi-layer marks */}
          <div className="bg-white border border-[#e7e9e4] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#202522]">Starter layered marks</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {STARTER_SVG_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSvgMarkup(sanitizeSvgMarkup(tpl.build(businessName, sanitizeHexColor(accentColor))));
                    setAssetId(undefined);
                    setAssetName(`${(businessName || 'Brand').slice(0, 24)} — ${tpl.name}`);
                    setErrorMsg(null);
                  }}
                  className="text-left rounded-lg border border-[#e7e9e4] hover:border-[#087b5a] bg-[#fbfbf9] p-3 space-y-2 transition-colors"
                >
                  <div
                    className="h-12 flex items-center justify-center overflow-hidden invoice-svg-slot"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeSvgMarkup(tpl.build(businessName, sanitizeHexColor(accentColor))),
                    }}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#202522]">{tpl.name}</p>
                    <p className="text-[11px] text-[#646c66] line-clamp-2 mt-0.5">{tpl.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* AI Layered SVG generator (Nano Banana 3 v1beta) */}
          <div className="bg-white border border-[#e7e9e4] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#202522]">Generate layered SVG with AI</h2>
              <span className="text-[11px] text-[#6d7670]">Requires billing-enabled key in Settings &gt; Secrets</span>
            </div>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.svgPrompt}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Botanical leaf emblem paired with clean serif wordmark for an independent architecture practice"
              className="w-full rounded-md border border-[#e3e7e1] bg-white px-3 py-2 text-[13px] text-[#262d28] placeholder:text-[#969e98] outline-none focus:border-[#087b5a] focus:ring-2 focus:ring-[#e4f4ec] resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Graphic style"
                  value={assetStyle}
                  onChange={(e) => setAssetStyle(e.target.value)}
                  className="rounded-md border border-[#e3e7e1] bg-[#f8f8f4] px-2.5 py-1.5 text-xs text-[#2c342f] outline-none focus:border-[#087b5a]"
                >
                  {STYLE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Detail level"
                  value={quality}
                  onChange={(e) => setQuality(e.target.value === 'HIGH' ? 'HIGH' : 'MEDIUM')}
                  className="rounded-md border border-[#e3e7e1] bg-[#f8f8f4] px-2.5 py-1.5 text-xs text-[#2c342f] outline-none focus:border-[#087b5a]"
                >
                  <option value="MEDIUM">Balanced detail</option>
                  <option value="HIGH">High precision</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#202522] hover:bg-[#323a35] text-white text-xs font-medium disabled:opacity-60 whitespace-nowrap"
              >
                {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>{generating ? 'Generating layers…' : 'Generate layered SVG'}</span>
              </button>
            </div>
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-lg border border-[#e9cfc9] bg-[#fdf5f3] px-3 py-2.5 text-xs text-[#8f3428]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Layer & Text Inspector */}
        <div className="xl:col-span-5 bg-white border border-[#e7e9e4] rounded-xl p-5 space-y-4">
          <div className="inline-flex rounded-lg bg-[#f2f2ec] p-0.5 w-full">
            <button
              type="button"
              onClick={() => setInspectorTab('layers')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                inspectorTab === 'layers' ? 'bg-white text-[#202522]' : 'text-[#5f6862] hover:text-[#202522]'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Layers ({layers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('text')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                inspectorTab === 'text' ? 'bg-white text-[#202522]' : 'text-[#5f6862] hover:text-[#202522]'
              }`}
            >
              <TypeIcon className="w-3.5 h-3.5" />
              <span>Text ({textNodes.length})</span>
            </button>
          </div>

          {inspectorTab === 'layers' ? (
            layers.length === 0 ? (
              <p className="text-xs text-[#646c66] py-6 text-center">
                No top-level <code className="font-mono">&lt;g&gt;</code> groups found in this SVG. Pick a starter mark or upload a grouped vector file to toggle and reorder layers.
              </p>
            ) : (
              <ul className="divide-y divide-[#f0f1ed]">
                {layers.map((layer) => (
                  <li key={`${layer.index}-${layer.label}`} className="py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleLayerVisibility(layer.index)}
                        aria-label={layer.visible ? `Hide ${layer.label}` : `Show ${layer.label}`}
                        className="p-1.5 rounded-md text-[#555f58] hover:bg-[#f2f3ee] hover:text-[#202522]"
                      >
                        {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-[#a1a9a3]" />}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-medium truncate ${
                            layer.visible ? 'text-[#202522]' : 'text-[#9aa29c] line-through'
                          }`}
                        >
                          {layer.label}
                        </p>
                        <p className="text-[11px] text-[#7c857e] tabular-nums">
                          {layer.childCount} element{layer.childCount === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {layer.primaryFill && (
                        <label title="Change fill color" className="inline-flex items-center gap-1 text-[10px] text-[#646c66] cursor-pointer">
                          <span>Fill</span>
                          <input
                            type="color"
                            aria-label={`${layer.label} fill color`}
                            value={layer.primaryFill}
                            onChange={(e) => recolorLayer(layer.index, 'fill', e.target.value)}
                            className="w-6 h-6 rounded border border-[#dfe3dc] cursor-pointer bg-transparent p-0"
                          />
                        </label>
                      )}
                      {layer.primaryStroke && (
                        <label title="Change stroke color" className="inline-flex items-center gap-1 text-[10px] text-[#646c66] cursor-pointer">
                          <span>Stroke</span>
                          <input
                            type="color"
                            aria-label={`${layer.label} stroke color`}
                            value={layer.primaryStroke}
                            onChange={(e) => recolorLayer(layer.index, 'stroke', e.target.value)}
                            className="w-6 h-6 rounded border border-[#dfe3dc] cursor-pointer bg-transparent p-0"
                          />
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() => moveLayer(layer.index, -1)}
                        disabled={layer.index === 0}
                        aria-label={`Move ${layer.label} backward`}
                        title="Move layer backward"
                        className="p-1 rounded text-[#646c66] hover:bg-[#f2f3ee] disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLayer(layer.index, 1)}
                        disabled={layer.index === layers.length - 1}
                        aria-label={`Move ${layer.label} forward`}
                        title="Move layer forward"
                        className="p-1 rounded text-[#646c66] hover:bg-[#f2f3ee] disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : textNodes.length === 0 ? (
            <p className="text-xs text-[#646c66] py-6 text-center">
              No editable <code className="font-mono">&lt;text&gt;</code> elements detected in this graphic.
            </p>
          ) : (
            <div className="space-y-3">
              {textNodes.map((node) => (
                <div key={node.index} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`svg-text-${node.index}`}
                      className="text-[11px] font-medium text-[#5e6761]"
                    >
                      Text layer {node.index + 1}
                    </label>
                    {node.fill && (
                      <input
                        type="color"
                        aria-label={`Text layer ${node.index + 1} color`}
                        value={node.fill}
                        onChange={(e) => updateTextColor(node.index, e.target.value)}
                        className="w-5 h-5 rounded border border-[#dfe3dc] cursor-pointer bg-transparent p-0"
                      />
                    )}
                  </div>
                  <input
                    id={`svg-text-${node.index}`}
                    maxLength={120}
                    value={node.text}
                    onChange={(e) => updateTextContent(node.index, e.target.value)}
                    className="w-full rounded-md border border-[#e3e7e1] bg-white px-3 py-1.5 text-xs text-[#262d28] outline-none focus:border-[#087b5a] focus:ring-2 focus:ring-[#e4f4ec]"
                  />
                </div>
              ))}
            </div>
          )}

          {savedAssets.length > 0 && (
            <div className="pt-4 border-t border-[#eceee9] space-y-2.5">
              <h3 className="text-xs font-semibold text-[#202522]">
                Saved marks ({savedAssets.length})
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {savedAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#eceee9] px-3 py-2 bg-[#fbfbf9]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSvgMarkup(sanitizeSvgMarkup(asset.svgMarkup));
                        setAssetId(asset.id);
                        setAssetName(asset.name);
                        setPrompt(asset.prompt);
                      }}
                      className="flex items-center gap-3 min-w-0 text-left flex-1"
                    >
                      <div
                        className="w-16 h-8 flex items-center overflow-hidden shrink-0 invoice-svg-slot"
                        dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(asset.svgMarkup) }}
                      />
                      <span className="text-xs font-medium text-[#202522] truncate">{asset.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteAsset(asset.id)}
                      aria-label={`Delete ${asset.name}`}
                      className="p-1.5 rounded text-[#9d5a50] hover:bg-[#fbf1ef]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
