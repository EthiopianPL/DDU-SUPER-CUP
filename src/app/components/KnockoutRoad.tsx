import { useEffect, useRef, type RefObject } from 'react';
import { useNavigate } from 'react-router';
import { knockoutRoad, thirdPlaceTie, type RoadTie } from '../../data/knockout';
import { useLeagueVersion } from '../../data/live';
import { DepartmentMark } from './DepartmentMark';

const CARD_W = 112;
const CARD_H = 52;
const PITCH_W = 1040;
const PITCH_H = 580;

type Box = { x: number; y: number };

const leftX = [12, 164, 316];
const rightX = [916, 764, 612];
const finalX = (PITCH_W - CARD_W) / 2;
const sixteenY = [28, 168, 332, 472];

const leftSixteen = sixteenY.map((y) => ({ x: leftX[0], y }));
const rightSixteen = sixteenY.map((y) => ({ x: rightX[0], y }));
const leftQuarters = [pairY(0), pairY(1)].map((y) => ({ x: leftX[1], y }));
const rightQuarters = [pairY(0), pairY(1)].map((y) => ({ x: rightX[1], y }));
const leftSemi: Box = { x: leftX[2], y: joinY(leftQuarters[0].y, leftQuarters[1].y) };
const rightSemi: Box = { x: rightX[2], y: leftSemi.y };
const finalBox: Box = { x: finalX, y: leftSemi.y };
const thirdBox: Box = { x: finalX, y: 478 };

const leftSixteenSlots = [1, 8, 2, 7];
const rightSixteenSlots = [3, 6, 4, 5];

export function KnockoutRoad({ compact = false }: { compact?: boolean }) {
  const version = useLeagueVersion();
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  void version;
  const ties = knockoutRoad();
  const pick = (stage: RoadTie['stage'], slot: number) => ties.find((tie) => tie.stage === stage && tie.slot === slot);
  const open = (id: string) => navigate(`/match/${id}`);

  useAutoSlide(scrollRef, compact);

  return (
    <section
      className={`overflow-hidden border border-[#d4a017]/35 bg-[#05070c] shadow-[0_24px_70px_rgba(0,0,0,0.45)] ${
        compact ? '-mx-4 rounded-2xl' : '-mx-4 rounded-[28px]'
      }`}
    >
      <header
        className={`border-b border-white/10 bg-[radial-gradient(circle_at_50%_0%,#24365c_0%,transparent_58%)] text-center ${
          compact ? 'px-3 py-3' : 'px-4 py-6'
        }`}
      >
        {compact ? (
          <>
            <h2 className="text-2xl font-black uppercase tracking-[0.14em] text-white">Knockout</h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-white/50">Last road to final</p>
          </>
        ) : (
          <>
            <p className="text-[11px] font-black uppercase tracking-[0.42em] text-[#f5c518]">Dire Dawa University</p>
            <h2 className="mt-2 text-4xl font-black uppercase tracking-[0.12em] text-white sm:text-5xl">Knockout</h2>
            <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.28em] text-white/50">Super Cup · last 16 to the final</p>
          </>
        )}
      </header>
      <div className="relative">
        {compact && (
          <>
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[#05070c] to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[#05070c] to-transparent" />
          </>
        )}
        <div
          ref={scrollRef}
          className={`overflow-x-auto ${compact ? 'px-2 py-3 scrollbar-none' : 'px-3 py-5'}`}
          style={compact ? { scrollbarWidth: 'none', msOverflowStyle: 'none' } : undefined}
        >
          <div className="relative mx-auto" style={{ width: PITCH_W, height: PITCH_H }}>
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f5c518]/10 blur-3xl" />
            <BracketLines />
            {!compact && (
              <>
                <ColumnLabel x={leftX[0]} label="Last 16" />
                <ColumnLabel x={leftX[1]} label="Quarters" />
                <ColumnLabel x={leftX[2]} label="Semis" />
                <ColumnLabel x={rightX[2]} label="Semis" />
                <ColumnLabel x={rightX[1]} label="Quarters" />
                <ColumnLabel x={rightX[0]} label="Last 16" />
              </>
            )}
            {leftSixteen.map((box, index) => (
              <TieCard key={`l16-${index}`} tie={pick('r16', leftSixteenSlots[index])} box={box} onOpen={open} compact={compact} />
            ))}
            {rightSixteen.map((box, index) => (
              <TieCard key={`r16-${index}`} tie={pick('r16', rightSixteenSlots[index])} box={box} onOpen={open} compact={compact} />
            ))}
            {leftQuarters.map((box, index) => (
              <TieCard key={`lq-${index}`} tie={pick('qf', index + 1)} box={box} onOpen={open} compact={compact} />
            ))}
            {rightQuarters.map((box, index) => (
              <TieCard key={`rq-${index}`} tie={pick('qf', index + 3)} box={box} onOpen={open} compact={compact} />
            ))}
            <TieCard tie={pick('sf', 1)} box={leftSemi} onOpen={open} compact={compact} />
            <TieCard tie={pick('sf', 2)} box={rightSemi} onOpen={open} compact={compact} />
            <div className="absolute flex flex-col items-center" style={{ left: finalBox.x - 16, top: finalBox.y - (compact ? 72 : 86), width: CARD_W + 32 }}>
              <TrophyMark compact={compact} />
              <p className={`mt-1 font-black uppercase tracking-[0.42em] text-[#f5c518] ${compact ? 'text-[10px]' : 'text-[11px]'}`}>Final</p>
            </div>
            <TieCard tie={pick('final', 1)} box={finalBox} onOpen={open} champion compact={compact} />
            <p
              className="absolute text-center text-[10px] font-black uppercase tracking-[0.28em] text-white/70"
              style={{ left: thirdBox.x, top: thirdBox.y - 20, width: CARD_W }}
            >
              3rd place
            </p>
            <TieCard tie={thirdPlaceTie()} box={thirdBox} onOpen={open} compact={compact} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Slow left↔right pan so team names stay full-size and readable on mobile. */
function useAutoSlide(ref: RefObject<HTMLDivElement | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    let direction = 1;
    let paused = false;
    let resumeTimer: number | undefined;
    let raf = 0;
    const speed = 0.55;

    // Start centered on the Final so the first glance is meaningful.
    const centerFinal = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      el.scrollLeft = Math.max(0, Math.min(max, finalBox.x + CARD_W / 2 - el.clientWidth / 2));
    };
    centerFinal();

    const pause = () => {
      paused = true;
      window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        paused = false;
      }, 2800);
    };

    const tick = () => {
      if (!paused) {
        const max = el.scrollWidth - el.clientWidth;
        if (max > 0) {
          el.scrollLeft += direction * speed;
          if (el.scrollLeft >= max - 0.5) {
            el.scrollLeft = max;
            direction = -1;
          } else if (el.scrollLeft <= 0.5) {
            el.scrollLeft = 0;
            direction = 1;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    el.addEventListener('pointerdown', pause, { passive: true });
    el.addEventListener('touchstart', pause, { passive: true });
    el.addEventListener('wheel', pause, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resumeTimer);
      el.removeEventListener('pointerdown', pause);
      el.removeEventListener('touchstart', pause);
      el.removeEventListener('wheel', pause);
    };
  }, [enabled, ref]);
}

function BracketLines() {
  const paths = [
    spine(leftSixteen[0], leftSixteen[1], leftQuarters[0], 'left'),
    spine(leftSixteen[2], leftSixteen[3], leftQuarters[1], 'left'),
    spine(leftQuarters[0], leftQuarters[1], leftSemi, 'left'),
    spine(leftSemi, leftSemi, finalBox, 'left'),
    spine(rightSixteen[0], rightSixteen[1], rightQuarters[0], 'right'),
    spine(rightSixteen[2], rightSixteen[3], rightQuarters[1], 'right'),
    spine(rightQuarters[0], rightQuarters[1], rightSemi, 'right'),
    spine(rightSemi, rightSemi, finalBox, 'right'),
    [`M ${finalBox.x + CARD_W / 2} ${finalBox.y + CARD_H} V ${thirdBox.y}`],
  ].flat();

  return (
    <svg className="pointer-events-none absolute inset-0" viewBox={`0 0 ${PITCH_W} ${PITCH_H}`} aria-hidden="true">
      {paths.map((path) => (
        <path key={path} d={path} fill="none" stroke="rgba(255,255,255,0.82)" strokeWidth="1.5" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

function spine(top: Box, bottom: Box, target: Box, side: 'left' | 'right') {
  const fromX = side === 'left' ? top.x + CARD_W : top.x;
  const toX = side === 'left' ? target.x : target.x + CARD_W;
  const rail = side === 'left' ? fromX + (toX - fromX) / 2 : toX + (fromX - toX) / 2;
  const topY = top.y + CARD_H / 2;
  const bottomY = bottom.y + CARD_H / 2;
  const targetY = target.y + CARD_H / 2;
  if (top === bottom) return [`M ${fromX} ${topY} H ${toX}`];
  return [
    `M ${fromX} ${topY} H ${rail} V ${bottomY} H ${fromX}`,
    `M ${rail} ${targetY} H ${toX}`,
  ];
}

function pairY(index: number) {
  const top = sixteenY[index * 2];
  const bottom = sixteenY[index * 2 + 1];
  return (top + CARD_H / 2 + bottom + CARD_H / 2) / 2 - CARD_H / 2;
}

function joinY(top: number, bottom: number) {
  return (top + CARD_H / 2 + bottom + CARD_H / 2) / 2 - CARD_H / 2;
}

function ColumnLabel({ x, label }: { x: number; label: string }) {
  return (
    <p className="absolute top-0 text-center text-[10px] font-black uppercase tracking-[0.18em] text-white/40" style={{ left: x, width: CARD_W }}>
      {label}
    </p>
  );
}

function TieCard({
  tie,
  box,
  onOpen,
  champion = false,
  compact = false,
}: {
  tie?: RoadTie;
  box: Box;
  onOpen: (id: string) => void;
  champion?: boolean;
  compact?: boolean;
}) {
  const fixture = tie?.fixture;
  const className = `absolute overflow-hidden rounded-md border text-left shadow-[0_10px_24px_rgba(0,0,0,0.35)] ${champion ? 'border-[#f5c518] bg-[#1a1406]' : 'border-white/20 bg-[#101726]'}`;
  const body = (
    <>
      <SideRow tie={tie} home compact={compact} />
      <div className="h-px bg-white/10" />
      <SideRow tie={tie} compact={compact} />
    </>
  );
  const style = { left: box.x, top: box.y, width: CARD_W, height: CARD_H };
  if (!fixture) return <article className={className} style={style}>{body}</article>;
  return (
    <button type="button" className={`${className} transition hover:border-[#f5c518]`} style={style} onClick={() => onOpen(fixture.id)}>
      {body}
    </button>
  );
}

function SideRow({ tie, home = false, compact = false }: { tie?: RoadTie; home?: boolean; compact?: boolean }) {
  const side = home ? tie?.home : tie?.away;
  const fixture = tie?.fixture;
  const scored = fixture && fixture.status !== 'upcoming';
  const score = scored ? (home ? fixture.homeScore : fixture.awayScore) : undefined;
  const teamId = side?.team?.id || (home ? fixture?.homeId : fixture?.awayId);
  const winId = winnerId(fixture);
  const isWinner = Boolean(winId && teamId && teamId === winId);
  const isLoser = Boolean(winId && teamId && teamId !== winId);
  const isPopulated = Boolean(side?.team);
  const placeholderLabel = side?.label && !/^(Winner|Loser)\b/i.test(side.label) ? side.label : '';
  // Compact home: short names at full size so they stay readable without zoom.
  const displayName = compact
    ? side?.team?.shortName || side?.team?.name || placeholderLabel
    : side?.team?.name || placeholderLabel;

  return (
    <div
      className={`flex h-[25px] items-center gap-1 px-1.5 transition-all duration-300 ${
        isWinner
          ? 'bg-[#f5c518]/[0.09]'
          : isPopulated
          ? 'bg-white/[0.03]'
          : ''
      }`}
      style={isLoser ? { filter: 'blur(0.85px)', opacity: 0.38 } : undefined}
    >
      {side?.team ? (
        <DepartmentMark
          key={side.team.id}
          id={side.team.id}
          name={side.team.name}
          shortName={side.team.shortName}
          color={side.team.color}
          size={16}
          src={side.team.crestUrl || undefined}
          className={`!rounded-full object-cover shrink-0 overflow-hidden shadow-sm transition-all duration-300 ${
            isWinner
              ? 'ring-1 ring-[#f5c518]/80 shadow-[0_0_8px_rgba(245,197,24,0.3)]'
              : isLoser
              ? 'ring-1 ring-white/10'
              : 'ring-1 ring-white/15 bg-[#0b1329]'
          }`}
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-dashed border-white/20 bg-white/[0.04]"
        >
          <span className="h-1 w-1 rounded-full bg-white/25" />
        </span>
      )}
      <span
        title={side?.team?.name || displayName || undefined}
        className={`min-w-0 flex-1 truncate tracking-tight transition-all duration-300 ${
          compact ? 'text-[11px]' : 'text-[9.5px]'
        } ${
          isWinner
            ? 'font-black text-[#f5c518]'
            : isLoser
            ? 'font-normal text-white/50'
            : isPopulated
            ? 'font-bold text-white'
            : 'font-medium text-white/45'
        }`}
      >
        {displayName}
      </span>
      {score != null && (
        <span
          className={`font-mono text-[11px] transition-colors duration-300 ${
            isWinner ? 'font-black text-[#f5c518]' : 'font-bold text-white/80'
          }`}
        >
          {score}
        </span>
      )}
    </div>
  );
}

function winnerId(fixture?: RoadTie['fixture']) {
  if (!fixture) return undefined;
  const isFinished = fixture.detail === 'finished' || fixture.status === 'finished';
  if (!isFinished || fixture.confirmed === false) return undefined;
  if (fixture.pensHome != null && fixture.pensAway != null && fixture.pensHome !== fixture.pensAway) {
    return fixture.pensHome > fixture.pensAway ? fixture.homeId : fixture.awayId;
  }
  const home = fixture.homeScore ?? 0;
  const away = fixture.awayScore ?? 0;
  if (home === away) return undefined;
  return home > away ? fixture.homeId : fixture.awayId;
}

function TrophyMark({ compact = false }: { compact?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={`${compact ? 'h-9 w-9' : 'h-12 w-12'} drop-shadow`} aria-hidden="true">
      <path d="M18 8h28v10c0 10-6 18-14 20-8-2-14-10-14-20V8Z" fill="#f5c518" />
      <path d="M18 14H8c0 9 5 14 10 16M46 14h10c0 9-5 14-10 16" fill="none" stroke="#f5c518" strokeWidth="3" />
      <path d="M28 38h8l2 8H26l2-8Z" fill="#ffe27a" />
      <path d="M20 50h24v5H20z" fill="#f5c518" />
      <circle cx="32" cy="22" r="5" fill="#fff6cc" />
    </svg>
  );
}
