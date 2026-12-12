import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Flame,
  Github,
  Layers,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PROFILE,
  PROJECTS,
  SOCIALS,
  TRAIL_MILESTONES,
  VENTURES,
} from '../data/portfolio';
import { ProjectCategory, ProjectItem } from '../types';
import { WorldInfoModalType } from './three/MountainResortWorld3D';

interface OverlayUIProps {
  scrollPhase: number;
  portalFlash: number;
  activeInfoModal: WorldInfoModalType;
  workshopOpen: boolean;
  onSetActiveInfoModal: (modal: WorldInfoModalType) => void;
  onSetWorkshopOpen: (open: boolean) => void;
  onJumpToT: (t: number) => void;
}

const CATEGORIES: ProjectCategory[] = ['ALL', 'AI & VISION', 'SOFTWARE', 'EDUCATION', 'CREATIVE'];

/**
 * Pure Diegetic Cinema Overlay:
 * - ZERO bottom progress bar ("0% -- 3D WEBGL" completely stripped).
 * - ZERO chapter number pills or floating slope/roof HUD text boxes.
 * - Ultra-clean minimal corner wordmark & modal triggers, leaving the frozen-time 3D cinema canvas
 *   100% pure and unobstructed until a user clicks a 3D Ice Block, Workshop Blueprint, Coffee Table,
 *   or arrives at the Final Summit Lift Sunset contact scene!
 */
export function OverlayUI({
  scrollPhase,
  portalFlash,
  activeInfoModal,
  workshopOpen,
  onSetActiveInfoModal,
  onSetWorkshopOpen,
  onJumpToT,
}: OverlayUIProps) {
  const [category, setCategory] = useState<ProjectCategory>('ALL');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [selectedVentureId, setSelectedVentureId] = useState<string>(VENTURES[1].id);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', replyTo: '', message: '' });
  const [sentNotice, setSentNotice] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedProject(null);
        onSetWorkshopOpen(false);
        onSetActiveInfoModal(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSetWorkshopOpen, onSetActiveInfoModal]);

  const inSunset = scrollPhase >= 0.922;
  const filteredProjects =
    category === 'ALL' ? PROJECTS : PROJECTS.filter((p) => p.category === category);
  const activeVenture =
    VENTURES.find((v) => v.id === selectedVentureId) ?? VENTURES[1];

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
      {/* Optical Warm Sunset Dissolve as Camera Zooms Deep Into the Real Framed Painting -> Live 3D Summit Scene! */}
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

      <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6">
        {/* WHISPER-QUIET CORNER CONTROLS (Zero full-width bar, zero progress/keyframe numbers!) */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onJumpToT(0)}
            className="pointer-events-auto rounded-full border border-white/20 bg-slate-950/40 px-3.5 py-1.5 font-display text-xs sm:text-sm font-extrabold tracking-wider text-white backdrop-blur-md transition hover:bg-slate-950/70"
          >
            POL TG
          </button>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSetWorkshopOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/40 px-3 py-1.5 font-mono text-[10px] font-bold tracking-wider text-white/95 backdrop-blur-md transition hover:bg-slate-950/75"
            >
              <Layers className="h-3 w-3 text-amber-300" />
              <span>12 BUILDS</span>
            </button>

            <button
              type="button"
              onClick={() => onSetActiveInfoModal('ventures')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/40 px-3 py-1.5 font-mono text-[10px] font-bold tracking-wider text-white/95 backdrop-blur-md transition hover:bg-slate-950/75"
            >
              <Coffee className="h-3 w-3 text-amber-300" />
              <span>VENTURES</span>
            </button>

            <button
              type="button"
              onClick={() => onJumpToT(0.985)}
              className="inline-flex items-center gap-1 rounded-full border border-amber-200/50 bg-amber-300/90 px-3.5 py-1.5 font-mono text-[10px] font-extrabold tracking-wider text-slate-950 shadow-lg backdrop-blur-md transition hover:bg-amber-200"
            >
              <span>CONTACT</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* FINAL KEYFRAME: LIVE 3D TOP-LIFT SUNSET CONTACT CARD BESIDE WAVING STICKMAN */}
        {inSunset && (
          <div className="pointer-events-auto my-auto w-full max-w-md cinema-panel-sunset rounded-3xl p-5 text-white max-h-[80vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div>
                <div className="font-mono text-[10px] tracking-[0.2em] text-amber-300">
                  MOUNTAIN LIFT SUMMIT · @YABOIPOLYGON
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

        <div />
      </div>

      {/* DIEGETIC 3D ICE-BLOCK & CABIN COFFEE-TABLE INSPECTOR MODAL (Opens ONLY on 3D object click!) */}
      {activeInfoModal && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => onSetActiveInfoModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cinema-panel-warm relative w-full max-w-xl rounded-3xl p-6 text-amber-50 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 border-b border-amber-200/20 pb-3.5">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.18em] text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  {activeInfoModal === 'bio' && 'POL TG // IDENTITY & ATHLETICISM'}
                  {activeInfoModal === 'stem' && 'ACADEMIC TRACK // KOREA UNIVERSITY'}
                  {activeInfoModal === 'ventures' && 'CABIN LOUNGE // 4 ACTIVE VENTURES'}
                </div>
                <h3 className="mt-1 font-display text-2xl font-extrabold text-white">
                  {activeInfoModal === 'bio' && 'Software Builder · Calisthenics · Windmills'}
                  {activeInfoModal === 'stem' && PROFILE.uniTarget}
                  {activeInfoModal === 'ventures' && 'Ventures & Outbound Systems'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSetActiveInfoModal(null)}
                aria-label="Close inspector"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-200/30 bg-black/45 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeInfoModal === 'bio' && (
              <div className="mt-4 space-y-3 text-sm text-amber-100/90 leading-relaxed">
                <p>{TRAIL_MILESTONES[1].summary}</p>
                <p>{TRAIL_MILESTONES[2].summary}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <a
                    href="https://www.instagram.com/polxgone/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-amber-200"
                  >
                    @polxgone <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={PROFILE.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 font-mono text-xs font-bold text-white hover:bg-white/20"
                  >
                    Open Portal Hub <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}

            {activeInfoModal === 'stem' && (
              <div className="mt-4 space-y-3 text-sm text-amber-100/90 leading-relaxed">
                <p>{TRAIL_MILESTONES[0].summary}</p>
                <div className="rounded-2xl border border-amber-200/20 bg-black/35 p-3.5 font-mono text-xs text-sky-200">
                  {PROFILE.ibTarget}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href="https://yaboipolygon.github.io/LLOP/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-amber-200"
                  >
                    Launch LLOP IB &amp; Korea Tracker <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href="https://www.instagram.com/studxgone/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 font-mono text-xs font-bold text-white hover:bg-white/20"
                  >
                    @studxgone <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}

            {activeInfoModal === 'ventures' && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {VENTURES.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVentureId(v.id)}
                      className={`rounded-full px-3 py-1 font-mono text-[11px] font-bold transition ${
                        activeVenture.id === v.id
                          ? 'bg-amber-300 text-slate-950'
                          : 'bg-white/10 text-amber-100 hover:bg-white/20'
                      }`}
                    >
                      {v.title.split(' ')[0]}
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl border border-amber-200/25 bg-black/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-lg font-bold text-white">
                      {activeVenture.title}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                      <Flame className="h-3 w-3" /> {activeVenture.kpi}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-amber-100/90 leading-relaxed">
                    {activeVenture.summary}
                  </p>
                  {activeVenture.href && (
                    <a
                      href={activeVenture.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-1.5 font-mono text-xs font-bold text-slate-950 hover:bg-amber-200"
                    >
                      {activeVenture.hrefLabel ?? 'Open Link'} <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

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
    </>
  );
}
