// Exports one course of data/curriculum.json as a printable HTML page (then PDF via Chromium),
// using the app's own Markdown renderer, diagrams and stylesheet.
// Usage: npx tsx scripts/export-course.tsx <course-slug> <out.html>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Markdown } from '../src/components/Markdown';
import { PROVENANCE, STATUS } from '../src/components/badges';

const [slug, out] = process.argv.slice(2);
const cur = JSON.parse(readFileSync(join(process.cwd(), 'data', 'curriculum.json'), 'utf8'));
const course = cur.courses.find((c: any) => c.slug === slug);
if (!course) throw new Error(`No course ${slug}`);
const cssDir = join(process.cwd(), '.next', 'static', 'css');
const css = readdirSync(cssDir).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(cssDir, f), 'utf8')).join('\n');
const srcByKey = new Map(cur.sources.map((s: any) => [s.key, s]));

const Badge = ({ p }: { p: string }) => <span className={`chip ${PROVENANCE[p]?.cls ?? ''}`}>{PROVENANCE[p]?.label ?? p}</span>;
const cited = new Set<string>();
const cite = (keys: string[] = []) => keys.filter((k) => srcByKey.has(k)).map((k) => { cited.add(k); return k; });

const Doc = () => (
  <div className="doc">
    <section className="cover">
      <p className="eyebrow">L3 LEA · Université d'Orléans · {course.semesters.join(', ')} · taught in English</p>
      <h1 className="font-serif">Introduction to International Tourism</h1>
      <p className="subtitle font-serif">{course.title}</p>
      <p className="meta">Course as it appears in LEA·Study on {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · {STATUS[course.researchStatus]?.label}</p>
      <div className="box"><b>About the course.</b> {course.officialDescription}</div>
      {course.uncertainties.length > 0 && (
        <div className="box warn"><b>To keep in mind</b><ul>{course.uncertainties.map((u: string) => <li key={u}>{u}</li>)}</ul></div>
      )}
      <div className="box"><b>How to read the labels.</b> Each section says where it comes from:
        <ul>{Object.entries(PROVENANCE).map(([k, v]) => <li key={k}><Badge p={k} /> {v.hint}</li>)}</ul>
      </div>
      <h2 className="font-serif toc-title">Contents</h2>
      <ol className="toc">{course.chapters.map((ch: any, i: number) => <li key={ch.slug}><span>{String(i + 1).padStart(2, '0')}</span> {ch.title}</li>)}</ol>
    </section>
    {course.chapters.map((ch: any, i: number) => {
      cite(ch.sourceKeys);
      return (
        <section key={ch.slug} className="chapter">
          <p className="eyebrow">Chapter {i + 1} · {ch.priority} · {STATUS[ch.researchStatus]?.label}</p>
          <h1 className="font-serif">{ch.title}</h1>
          {ch.summary && <p className="lede font-serif">{ch.summary}</p>}
          {ch.note && <p className="note">{ch.note}</p>}
          {ch.sections.map((s: any, j: number) => (
            <article key={j} className="section">
              <div className="sec-head"><h2 className="font-serif">{s.title}</h2><Badge p={s.provenance} /></div>
              <Markdown text={s.body} className="prose-lea" />
              {cite(s.sourceKeys).length > 0 && <p className="refs">Sources: {s.sourceKeys.filter((k: string) => srcByKey.has(k)).map((k: string) => (srcByKey.get(k) as any).title).join(' · ')}</p>}
            </article>
          ))}
          {ch.notions.length > 0 && (
            <article className="section concepts">
              <h2 className="font-serif">Key concepts</h2>
              {ch.notions.map((n: any) => { cite(n.sourceKeys); return (
                <div key={n.slug} className="concept">
                  <h3 className="font-serif">{n.term}</h3>
                  <p><b>Definition.</b> {n.definition}</p>
                  {n.intuitive && <p><b>In simple terms.</b> {n.intuitive}</p>}
                  {n.analytical && <p><b>Going further.</b> {n.analytical}</p>}
                  {n.question && <p className="exam"><b>Exam angle.</b> {n.question}</p>}
                </div>
              ); })}
            </article>
          )}
        </section>
      );
    })}
    <section className="chapter">
      <h1 className="font-serif">Sources</h1>
      <ol className="sources">{[...cited].map((k) => { const s: any = srcByKey.get(k); return (
        <li key={k}><b>{s.title}</b>. {s.author}{s.publishedOn ? `, ${s.publishedOn}` : ''}.{s.type ? ` ${s.type}.` : ''}{s.url ? <> <span className="url">{s.url}</span></> : null}</li>
      ); })}</ol>
    </section>
  </div>
);

const print = `
@page { size: A4; margin: 18mm 16mm 20mm; }
html, body { background: #ffffff !important; }
body { color: #1f1b19; font-size: 10.5pt; }
.doc { max-width: 100%; }
.cover, .chapter { break-before: page; }
.cover { break-before: auto; }
.eyebrow { text-transform: uppercase; letter-spacing: .08em; font-size: 8pt; color: #6f655f; margin: 0 0 6px; }
h1.font-serif { font-size: 26pt; line-height: 1.1; margin: 0 0 8px; font-weight: 400; }
.cover h1 { font-size: 32pt; margin-top: 6mm; }
.subtitle { font-size: 16pt; color: #6f655f; margin: 0 0 14px; }
.meta { font-size: 9pt; color: #6f655f; margin-bottom: 14px; }
.lede { font-size: 13pt; font-style: italic; color: #4a4340; margin: 0 0 10px; }
.note { font-size: 9pt; color: #6f655f; }
.box { border: 1px solid #e8dfd0; border-radius: 10px; padding: 10px 12px; margin: 10px 0; font-size: 9.5pt; background: #fff; }
.box.warn { background: #fbf3d6; }
.box ul { margin: 6px 0 0 16px; list-style: disc; } .box li { margin: 3px 0; }
.toc-title { font-size: 16pt; margin: 18px 0 6px; font-weight: 400; }
.toc { list-style: none; padding: 0; } .toc li { padding: 5px 0; border-bottom: 1px solid #eee5d6; } .toc span { color: #8e3a62; font-weight: 600; margin-right: 8px; }
.section { margin-top: 16px; }
.sec-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; break-after: avoid; }
.sec-head h2, .concepts h2 { font-size: 15pt; margin: 0; font-weight: 400; break-after: avoid; }
.concepts > h2 + .concept { break-before: avoid; }
.prose-lea { max-width: none !important; font-size: 10.5pt !important; line-height: 1.55 !important; }
.prose-lea table { font-size: 9pt; } .prose-lea tr, .prose-lea li, figure { break-inside: avoid; }
.refs { font-size: 8.5pt; color: #6f655f; margin-top: 4px; }
.concept { border-left: 3px solid #EBA5C4; padding: 2px 0 2px 10px; margin: 10px 0; break-inside: avoid; }
.concept h3 { font-size: 12.5pt; margin: 0 0 4px; font-weight: 400; } .concept p { margin: 3px 0; }
.exam { color: #4a4340; }
.sources li { margin: 6px 0; font-size: 9pt; } .url { color: #6f655f; word-break: break-all; }
figure { box-shadow: none !important; }
`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Introduction to International Tourism</title><style>${css}</style><style>${print}</style></head><body>${renderToStaticMarkup(<Doc />)}</body></html>`;
writeFileSync(out, html);
console.log('written', out, `${course.chapters.length} chapters, ${cited.size} sources`);
