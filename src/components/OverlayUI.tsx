import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Flame,
  Github,
  Layers,
  MapPin,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import {
  CHAPTERS,
  PROFILE,
  PROJECTS,
  SOCIALS,
  TRAIL_MILESTONES,
  VENTURES,
} from '../data/portfolio';
import { ProjectCategory, ProjectItem } from '../types';

interface OverlayUIProps {
  scrollPhase: number;
  portalFlash: number;
  selectedMilestoneId: string | null;
  selectedVentureId: string | null;
  workshopOpen: boolean;
  onSelectMilestone: (id: string | null) => void;
  onSelectVenture: (id: string | null) => void;
  onSetWorkshopOpen: (open: boolean) => void;
  onJumpToT: (t: number) => void;
}

const CATEGORIES: ProjectCategory[] = ['ALL', 'AI & VISION', 'SOFTWARE', 'EDUCATION', 'CREATIVE'];

export function OverlayUI({
  scrollPhase,
  portalFlash,
  selectedMilestoneId,
  selectedVentureId,
  workshopOpen,
  onSelectMilestone,
  onSelectVenture,
  onSetWorkshopOpen,
  onJumpToT,
}: OverlayUIProps) {
  const [category, setCategory] = useState<ProjectCategory>('ALL');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', replyTo: '', message: '' });
  const [sentNotice, setSentNotice] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedProject(null);
        onSetWorkshopOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSetWorkshopOpen]);

  let currentChapter = CHAPTERS[0];
  for (const ch of CHAPTERS) {
    if (scrollPhase >= ch.scrollT - 0.08) currentChapter = ch;
  }

  const activeMilestone = TRAIL_MILESTONES.find((m) => m.id === selectedMilestoneId) ?? null;
  const activeVenture =
    VENTURES.find((v) => v.id === selectedVentureId) ??
    (scrollPhase >= 0.74 && scrollPhase < 0.89 ? VENTURES[1] : null);

  const inHero = scrollPhase < 0.08;
  const inSlope = scrollPhase >= 0.14 && scrollPhase < 0.45;
  const inJump = scrollPhase >= 0.45 && scrollPhase < 0.64;
  const inWorkshop = scrollPhase >= 0.64 && scrollPhase < 0.75;
  const inCocoa = scrollPhase >= 0.75 && scrollPhase < 0.885;
  const inSunset = scrollPhase >= 0.915;

  const filteredProjects =
    category === 'ALL' ? PROJECTS : PROJECTS.filter((p) => p.category === category);

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(PROFILE.githubUrl).catch(() => {});
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSentNotice(true);
    setContactForm({ name: '', replyTo: '', message: '' });
    window.setTimeout(() => setSentNotice(false), 3500);
  };

  return (
    <>
      {/* Optical Warm Sunset Dissolve as Camera Zooms Deep Into the Real Wall Photograph -> Final 3D Summit Scene! */}
      {portalFlash > 0.02 && (
        <div
          aria-hidden="true"
          style={{
            opacity: Math.min(0.92, portalFlash * 0.95),
            background:
              'radial-gradient(circle at 50% 50%, rgba(255, 241, 214, 0.95) 0%, rgba(251, 176, 112, 0.88) 55%, rgba(234, 138, 102, 0.85) 100%)',
          }}
          className="pointer-events-none fixed inset-0 z-20 transition-opacity duration-75"
        />
      )}

      <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
      {/* TOP NAVIGATION HEADER (Matching Reference Pill Style) */}
      <header className="px-4 sm:px-8 pt-3.5">
        <div className="pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-full border border-white/25 bg-slate-950/60 px-4 sm:px-5 py-2 backdrop-blur-xl text-white shadow-2xl">
          <button
            type="button"
            onClick={() => onJumpToT(0)}
            className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white"
          >
            POL TG <span className="text-sky-300 font-mono text-xs">// 3D</span>
          </button>

          <nav aria-label="Scene navigation" className="hidden lg:flex items-center gap-1">
            {CHAPTERS.map((ch) => {
              const active = ch.id === currentChapter.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onJumpToT(ch.scrollT)}
                  className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold tracking-[0.14em] transition ${
                    active ? 'bg-white text-slate-950 shadow-sm' : 'text-white/80 hover:bg-white/10'
                  }`}
                >
                  {ch.shortNav}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSetWorkshopOpen(!workshopOpen)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1 font-mono text-[10px] font-bold text-white/90 hover:bg-white/15 transition"
            >
              <Layers className="h-3 w-3 text-amber-300" />
              <span>PROJECTS</span>
            </button>

            <button
              type="button"
              onClick={() => onJumpToT(0.97)}
              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-200 via-orange-200 to-sky-200 px-3.5 py-1.5 font-mono text-[10px] font-extrabold tracking-wider text-slate-950 shadow-[0_0_20px_rgba(253,186,116,0.45)] transition hover:scale-105"
            >
              <span>GET IN TOUCH</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* MIDDLE CONTEXTUAL WAYPOINTS / OVERLAYS */}
      <div className="relative flex-1 px-4 sm:px-8 flex flex-col justify-end pb-4">
        {/* Top-Left Minimal Chapter Tag */}
        <div className="absolute left-4 sm:left-8 top-4">
          <div className="cinema-pill rounded-full px-3.5 py-1 font-mono text-[10px] font-bold tracking-[0.18em] text-white">
            {currentChapter.title}
          </div>
        </div>

        {/* Hero Controls (01 PEAK DROP) */}
        {inHero && (
          <div className="mx-auto mb-3 flex flex-col items-center gap-3 text-center">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onJumpToT(0.22)}
                className="cinema-pill inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold tracking-[0.14em] text-white hover:scale-105 transition"
              >
                <span>DROP IN &amp; RIDE</span>
                <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
              </button>
              <button
                type="button"
                onClick={() => onSetWorkshopOpen(true)}
                className="rounded-full bg-amber-300 px-4 py-2 text-xs font-bold tracking-[0.12em] text-slate-950 shadow-xl hover:bg-amber-200 transition"
              >
                12 BUILDS WALL ➔
              </button>
            </div>
            <div className="font-mono text-[10px] tracking-[0.2em] text-white drop-shadow">
              DRAG SCENE TO ORBIT CAMERA · SCROLL TO FLY INTO CABIN
            </div>
          </div>
        )}

        {/* Slope Milestone Readout Card (02 SLOPE) */}
        {inSlope && (
          <div className="pointer-events-auto mb-2 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {TRAIL_MILESTONES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMilestone(m.id)}
                  className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold border transition ${
                    activeMilestone?.id === m.id
                      ? 'border-amber-200 bg-slate-950/90 text-amber-300'
                      : 'border-white/40 bg-slate-950/55 text-white hover:bg-slate-950/80'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {activeMilestone && (
              <div className="cinema-pill max-w-md rounded-2xl p-3.5 text-white">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-amber-300">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {activeMilestone.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectMilestone(null)}
                    aria-label="Dismiss milestone"
                    className="text-white/70 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-1 font-display text-base font-bold">{activeMilestone.title}</div>
                <p className="mt-0.5 text-xs text-slate-200 leading-relaxed">
                  {activeMilestone.summary}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Chalet Roof Jump -> Parting Ways 180° Hook Into Balcony Window Cue (03 ROOF) */}
        {inJump && (
          <div className="mx-auto mb-2 cinema-pill rounded-full px-4 py-1.5 font-mono text-[10px] sm:text-xs font-semibold tracking-wider text-amber-200">
            {scrollPhase < 0.535
              ? 'LAUNCHING OFF CHALET SNOW ROOF ↓'
              : 'PARTING WAYS · 180° DRONE SWEEP INTO BALCONY WINDOW →'}
          </div>
        )}

        {/* Workshop Interior Prompt (04 WORKSHOP) */}
        {inWorkshop && !workshopOpen && (
          <div className="pointer-events-auto mx-auto mb-2 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSetWorkshopOpen(true)}
              className="cinema-panel-warm inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-mono text-xs font-bold tracking-wider text-amber-200 hover:bg-amber-300 hover:text-slate-950 transition"
            >
              <Layers className="h-4 w-4" />
              <span>INSPECT ALL 12 WORKSHOP BUILDS</span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToT(0.78)}
              className="rounded-full bg-amber-300 px-4 py-2.5 font-mono text-xs font-bold text-slate-950 hover:bg-amber-200 transition"
            >
              GLIDE PAST COCOA TABLES ➔
            </button>
          </div>
        )}

        {/* Cocoa Lounge & Tables Venture Panel (05 COCOA TABLES) */}
        {inCocoa && activeVenture && (
          <div className="pointer-events-auto mx-auto w-full max-w-2xl cinema-panel-warm rounded-2xl p-4 text-amber-50 mb-1">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-200/20">
              <div className="flex flex-wrap gap-1.5">
                {VENTURES.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectVenture(v.id)}
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold transition ${
                      activeVenture.id === v.id
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-white/10 text-amber-100 hover:bg-white/20'
                    }`}
                  >
                    <Coffee className="inline h-2.5 w-2.5 mr-1" />
                    {v.title.split(' ')[0]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onJumpToT(0.96)}
                className="rounded-full bg-amber-300 px-3 py-1 font-mono text-[10px] font-bold text-slate-950 hover:bg-amber-200 transition"
              >
                ZOOM INTO WALL PICTURE ➔
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.16em] text-amber-300">
                {activeVenture.code} · {activeVenture.kpi}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                <Flame className="h-2.5 w-2.5" /> {activeVenture.status}
              </span>
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-white">{activeVenture.title}</h3>
            <p className="mt-1 text-xs sm:text-sm text-amber-100/90 leading-relaxed">
              {activeVenture.summary}
            </p>
            {activeVenture.href && (
              <a
                href={activeVenture.href}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-300 hover:underline"
              >
                {activeVenture.hrefLabel} <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Sunset Summit Deck: Frosted Amber Connect Form & All 6 Socials Beside Waving Stickman */}
        {inSunset && (
          <div className="pointer-events-auto my-auto w-full max-w-md cinema-panel-sunset rounded-3xl p-5 text-white max-h-[78vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div>
                <div className="font-mono text-[10px] tracking-[0.2em] text-amber-300">
                  06 // GET IN TOUCH · MOUNTAIN LIFT SUMMIT
                </div>
                <h2 className="mt-1 font-display text-2xl font-extrabold">Let&apos;s Ride &amp; Build</h2>
              </div>
              <button
                type="button"
                onClick={() => onJumpToT(0)}
                className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-3 py-1 font-mono text-[10px] font-bold text-slate-950 hover:bg-amber-200 transition"
              >
                <RotateCcw className="h-3 w-3" /> REPLAY
              </button>
            </div>

            <form onSubmit={handleContactSubmit} className="mt-3.5 space-y-2.5">
              <input
                type="text"
                placeholder="NAME"
                required
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="w-full rounded-xl border border-white/20 bg-black/35 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-300/70 focus:border-amber-300 focus:outline-none"
              />
              <input
                type="text"
                placeholder="HANDLE / DISCORD / IG"
                required
                value={contactForm.replyTo}
                onChange={(e) => setContactForm({ ...contactForm, replyTo: e.target.value })}
                className="w-full rounded-xl border border-white/20 bg-black/35 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-300/70 focus:border-amber-300 focus:outline-none"
              />
              <textarea
                rows={2}
                placeholder="MESSAGE / PROJECT IDEA"
                required
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full rounded-xl border border-white/20 bg-black/35 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-300/70 focus:border-amber-300 focus:outline-none resize-none"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-orange-300 to-amber-200 px-4 py-2.5 font-mono text-xs font-extrabold tracking-wider text-slate-950 shadow-lg hover:brightness-105 transition"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sentNotice ? 'SIGNAL DISPATCHED — REACH OUT BELOW' : 'SEND TRANSMISSION'}</span>
              </button>
            </form>

            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/15 pt-3.5">
              {SOCIALS.map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/30 px-3 py-2 transition hover:border-amber-300/70 hover:bg-black/55"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[9px] text-amber-200/80 truncate">{s.label}</div>
                    <div className="text-xs font-bold text-white truncate group-hover:text-amber-300">
                      {s.handle}
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                </a>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between text-[10px] font-mono text-amber-100/85">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 hover:text-amber-300"
              >
                {copiedUrl ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedUrl ? 'GITHUB COPIED' : 'COPY @YABOIPOLYGON'}
              </button>
              <span>ESTONIA ➔ KOREA UNIV. &apos;27</span>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ULTRA-MINIMAL FLIGHT TRACK PROGRESS */}
      <footer className="px-4 sm:px-8 pb-3">
        <div className="mx-auto max-w-md cinema-pill rounded-full px-4 py-1.5 flex items-center gap-3 text-white font-mono text-[10px]">
          <span className="shrink-0 font-bold text-amber-300">
            {Math.round(scrollPhase * 100)}%
          </span>
          <div className="h-1.5 flex-1 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-300 via-amber-300 to-rose-300 transition-[width] duration-75"
              style={{ width: `${Math.max(4, scrollPhase * 100)}%` }}
            />
          </div>
          <span className="shrink-0 text-white/80">3D WEBGL</span>
        </div>
      </footer>

      {/* WORKSHOP PROJECTS DRAWER OVERLAY (12 BUILDS) */}
      {workshopOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => onSetWorkshopOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cinema-panel-warm relative w-full max-w-5xl rounded-3xl p-5 sm:p-6 text-amber-50 max-h-[86vh] flex flex-col"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/20 pb-3.5">
              <div>
                <div className="font-mono text-[11px] tracking-[0.2em] text-amber-300">
                  WORKSHOP DRAFTING WALL // 12 BUILT PROJECTS
                </div>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                  Engineered Web Apps &amp; AI Tools
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold transition ${
                      category === cat
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-white/10 text-amber-100 hover:bg-white/20'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onSetWorkshopOpen(false)}
                  aria-label="Close projects drawer"
                  className="ml-2 flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200/30 bg-black/45 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto pr-1">
              {filteredProjects.map((prj) => (
                <div
                  key={prj.id}
                  onClick={() => setSelectedProject(prj)}
                  className="group cursor-pointer rounded-2xl border border-amber-200/20 bg-black/45 p-4 transition hover:border-amber-300/75 hover:bg-black/70"
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-amber-300">
                    <span>BOARD #{prj.code}</span>
                    <span>{prj.category}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
                    {prj.title}
                  </h3>
                  <p className="mt-1 text-xs text-amber-100/80 line-clamp-2">{prj.tagline}</p>

                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
                    <span className="font-mono text-[10px] text-amber-200 underline decoration-amber-400/50">
                      Open Blueprint
                    </span>
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <a
                        href={prj.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${prj.title} repo`}
                        className="rounded-md border border-white/15 p-1 text-amber-100 hover:bg-white/15"
                      >
                        <Github className="h-3.5 w-3.5" />
                      </a>
                      {prj.liveUrl && (
                        <a
                          href={prj.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 rounded-md bg-amber-300/20 px-2 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-300 hover:text-slate-950"
                        >
                          LIVE <ArrowUpRight className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* INDIVIDUAL PROJECT BLUEPRINT INSPECTOR */}
      {selectedProject && (
        <div
          className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setSelectedProject(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cinema-panel-warm relative w-full max-w-xl rounded-3xl p-6 text-amber-50 max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-mono text-xs tracking-[0.18em] text-amber-300">
                  BOARD #{selectedProject.code} // {selectedProject.category}
                </div>
                <h3 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                  {selectedProject.title}
                </h3>
                <p className="mt-1 text-sm text-amber-100/85">{selectedProject.tagline}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                aria-label="Close blueprint"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-200/30 bg-black/45 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm sm:text-base leading-relaxed text-amber-50/95">
              {selectedProject.description}
            </p>

            <ul className="mt-4 space-y-2 rounded-2xl border border-amber-200/20 bg-black/35 p-4">
              {selectedProject.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-xs sm:text-sm text-amber-100">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {selectedProject.stack.map((tech) => (
                <span
                  key={tech}
                  className="rounded-lg border border-amber-200/25 bg-black/45 px-2.5 py-1 font-mono text-[11px] text-amber-200"
                >
                  {tech}
                </span>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-3 border-t border-white/15 pt-4">
              {selectedProject.liveUrl && (
                <a
                  href={selectedProject.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-200 transition"
                >
                  Launch Live App <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
              <a
                href={selectedProject.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition"
              >
                <Github className="h-4 w-4" /> GitHub Repo
              </a>
            </div>
          </div>
        </div>
      )}
      </div>
    </>
  );
}
