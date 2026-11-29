import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { knockoutRoad, stageLabel, thirdPlaceTie, type RoadTie } from '../../data/knockout';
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
  if (compact) return <CompactKnockoutSlider />;
  return <FullKnockoutBracket />;
}

/** Home: Motm-style discrete slides with full department names. */
function CompactKnockoutSlider({ autoSlideInterval = 5000 }: { autoSlideInterval?: number }) {
  const version = useLeagueVersion();
  const navigate = useNavigate();
  void version;

  const ties = knockoutRoad();
  const third = thirdPlaceTie();
  const slides: Array<{ label: string; ties: RoadTie[] }> = [
    { label: 'Last 16', ties: ties.filter((tie) => tie.stage === 'r16').sort((a, b) => a.slot - b.slot) },
    { label: 'Quarters', ties: ties.filter((tie) => tie.stage === 'qf').sort((a, b) => a.slot - b.slot) },
    { label: 'Semis', ties: ties.filter((tie) => tie.stage === 'sf').sort((a, b) => a.slot - b.slot) },
    {
      label: 'Final',
      ties: [...ties.filter((tie) => tie.stage === 'final'), ...(third ? [third] : [])],
    },
  ].filter((slide) => slide.ties.length > 0);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const total = slides.length;

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % total);
  }, [total]);

  const goToPrev = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    if (total <= 1 || isPaused) return;
    const timer = setInterval(goToNext, autoSlideInterval);
    return () => clearInterval(timer);
  }, [total, isPaused, autoSlideInterval, goToNext]);

  if (!total) {
    return (
      <section className="-mx-4 overflow-hidden rounded-2xl border border-[#d4a017]/35 bg-[#05070c] px-4 py-8 text-center shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        <h2 className="text-2xl font-black uppercase tracking-[0.14em] text-white">Knockout</h2>
        <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-white/50">Last road to final</p>
        <p className="mt-4 text-sm text-white/45">Knockout ties will appear here.</p>
      </section>
    );
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsPaused(false);
    if (touchStartX.current === null) return;
    const diffX = e.changedTouches[0].clientX - touchStartX.current;
    const diffY = touchStartY.current !== null ? e.changedTouches[0].clientY - touchStartY.current : 0;
    if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX < 0) goToNext();
      else goToPrev();
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  return (
    <section className="-mx-4 overflow-hidden rounded-2xl border border-[#d4a017]/35 bg-[#05070c] shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
      <header className="border-b border-white/10 bg-[radial-gradient(circle_at_50%_0%,#24365c_0%,transparent_58%)] px-3 py-3 text-center">
        <h2 className="text-2xl font-black uppercase tracking-[0.14em] text-white">Knockout</h2>
        <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-white/50">Last road to final</p>
      </header>

      <div
        className="group/ko relative"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="overflow-hidden px-3 py-3">
          <div
            className="flex transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${currentIndex * 100}%)` }}
          >
            {slides.map((slide) => (
              <div key={slide.label} className="w-full shrink-0 space-y-2 px-0.5">
                <p className="px-1 text-[10px] font-black uppercase tracking-[0.28em] text-[#f5c518]">{slide.label}</p>
                {slide.ties.map((tie) => (
                  <CompactTieRow
                    key={`${tie.stage}-${tie.slot}-${tie.home.label}`}
                    tie={tie}
                    onOpen={(id) => navigate(`/match/${id}`)}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {total > 1 && (
          <>
            <button
              type="button"
              title="Previous knockout round"
              aria-label="Previous knockout round"
              onClick={(e) => {
                e.stopPropagation();
                goToPrev();
              }}
              className="absolute left-2 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white shadow-lg backdrop-blur-md opacity-0 transition-all hover:scale-105 hover:bg-black/90 active:scale-95 group-hover/ko:opacity-100 sm:opacity-80"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Next knockout round"
              aria-label="Next knockout round"
              onClick={(e) => {
                e.stopPropagation();
                goToNext();
              }}
              className="absolute right-2 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white shadow-lg backdrop-blur-md opacity-0 transition-all hover:scale-105 hover:bg-black/90 active:scale-95 group-hover/ko:opacity-100 sm:opacity-80"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="flex items-center justify-between px-4 pb-3">
              <div className="flex items-center gap-1.5">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.label}
                    type="button"
                    aria-label={`Go to ${slide.label}`}
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === currentIndex ? 'w-6 bg-[#f5c518] shadow-sm' : 'w-2 bg-white/30 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
                {slides[currentIndex]?.label} · Auto-sliding
              </span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function CompactTieRow({ tie, onOpen }: { tie: RoadTie; onOpen: (id: string) => void }) {
  const fixture = tie.fixture;
  const isThird = tie.stage === 'final' && tie.slot === 0;
  const isChampionFinal = tie.stage === 'final' && tie.slot === 1;
  const roundLabel = isThird
    ? '3rd place'
    : isChampionFinal
      ? 'Final'
      : `${stageLabel(tie.stage)} · Tie ${tie.slot}`;

  const body = (
    <>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">{roundLabel}</span>
        {fixture && fixture.status !== 'upcoming' && (
          <span className="font-mono text-sm font-black text-[#f5c518]">
            {fixture.homeScore ?? 0} – {fixture.awayScore ?? 0}
          </span>
        )}
      </div>
      <CompactSide tie={tie} home />
      <div className="my-1 h-px bg-white/10" />
      <CompactSide tie={tie} />
    </>
  );

  const className =
    'w-full rounded-xl border px-3 py-2.5 text-left shadow-[0_10px_24px_rgba(0,0,0,0.35)] ' +
    (isChampionFinal ? 'border-[#f5c518] bg-[#1a1406]' : 'border-white/15 bg-[#101726]');

  if (!fixture) return <article className={className}>{body}</article>;
  return (
    <button type="button" className={`${className} transition hover:border-[#f5c518]`} onClick={() => onOpen(fixture.id)}>
      {body}
    </button>
  );
}

function CompactSide({ tie, home = false }: { tie: RoadTie; home?: boolean }) {
  const side = home ? tie.home : tie.away;
  const fixture = tie.fixture;
  const scored = fixture && fixture.status !== 'upcoming';
  const score = scored ? (home ? fixture.homeScore : fixture.awayScore) : undefined;
  const teamId = side.team?.id || (home ? fixture?.homeId : fixture?.awayId);
  const winId = winnerId(fixture);
  const isWinner = Boolean(winId && teamId && teamId === winId);
  const isLoser = Boolean(winId && teamId && teamId !== winId);
  const placeholderLabel = side.label && !/^(Winner|Loser)\b/i.test(side.label) ? side.label : '';
  const displayName = side.team?.name || placeholderLabel || 'TBD';

  return (
    <div
      className={`flex items-center gap-2 py-0.5 ${isWinner ? 'bg-[#f5c518]/[0.07]' : ''}`}
      style={isLoser ? { filter: 'blur(0.6px)', opacity: 0.42 } : undefined}
    >
      {side.team ? (
        <DepartmentMark
          id={side.team.id}
          name={side.team.name}
          shortName={side.team.shortName}
          color={side.team.color}
          size={22}
          src={side.team.crestUrl || undefined}
          className={`!rounded-full object-cover shrink-0 ${
            isWinner ? 'ring-1 ring-[#f5c518]/80' : 'ring-1 ring-white/15'
          }`}
        />
      ) : (
        <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-dashed border-white/20 bg-white/[0.04]" />
      )}
      <span
        className={`min-w-0 flex-1 text-[13px] leading-snug tracking-tight ${
          isWinner ? 'font-black text-[#f5c518]' : isLoser ? 'font-medium text-white/55' : 'font-bold text-white'
        }`}
      >
        {displayName}
      </span>
      {score != null && (
        <span className={`font-mono text-sm ${isWinner ? 'font-black text-[#f5c518]' : 'font-bold text-white/80'}`}>
          {score}
        </span>
      )}
    </div>
  );
}

function FullKnockoutBracket() {
  const version = useLeagueVersion();
  const navigate = useNavigate();
  void version;
  const ties = knockoutRoad();
  const pick = (stage: RoadTie['stage'], slot: number) => ties.find((tie) => tie.stage === stage && tie.slot === slot);
  const open = (id: string) => navigate(`/match/${id}`);

  return (
    <section className="-mx-4 overflow-hidden rounded-[28px] border border-[#d4a017]/35 bg-[#05070c] shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
      <header className="border-b border-white/10 bg-[radial-gradient(circle_at_50%_0%,#24365c_0%,transparent_58%)] px-4 py-6 text-center">
        <p className="text-[11px] font-black uppercase tracking-[0.42em] text-[#f5c518]">Dire Dawa University</p>
        <h2 className="mt-2 text-4xl font-black uppercase tracking-[0.12em] text-white sm:text-5xl">Knockout</h2>
        <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.28em] text-white/50">Super Cup · last 16 to the final</p>
      </header>
      <div className="overflow-x-auto px-3 py-5">
        <div className="relative mx-auto" style={{ width: PITCH_W, height: PITCH_H }}>
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f5c518]/10 blur-3xl" />
          <BracketLines />
          <ColumnLabel x={leftX[0]} label="Last 16" />
          <ColumnLabel x={leftX[1]} label="Quarters" />
          <ColumnLabel x={leftX[2]} label="Semis" />
          <ColumnLabel x={rightX[2]} label="Semis" />
          <ColumnLabel x={rightX[1]} label="Quarters" />
          <ColumnLabel x={rightX[0]} label="Last 16" />
          {leftSixteen.map((box, index) => (
            <TieCard key={`l16-${index}`} tie={pick('r16', leftSixteenSlots[index])} box={box} onOpen={open} />
          ))}
          {rightSixteen.map((box, index) => (
            <TieCard key={`r16-${index}`} tie={pick('r16', rightSixteenSlots[index])} box={box} onOpen={open} />
          ))}
          {leftQuarters.map((box, index) => (
            <TieCard key={`lq-${index}`} tie={pick('qf', index + 1)} box={box} onOpen={open} />
          ))}
          {rightQuarters.map((box, index) => (
            <TieCard key={`rq-${index}`} tie={pick('qf', index + 3)} box={box} onOpen={open} />
          ))}
          <TieCard tie={pick('sf', 1)} box={leftSemi} onOpen={open} />
          <TieCard tie={pick('sf', 2)} box={rightSemi} onOpen={open} />
          <div className="absolute flex flex-col items-center" style={{ left: finalBox.x - 16, top: finalBox.y - 86, width: CARD_W + 32 }}>
            <TrophyMark />
            <p className="mt-1 text-[11px] font-black uppercase tracking-[0.42em] text-[#f5c518]">Final</p>
          </div>
          <TieCard tie={pick('final', 1)} box={finalBox} onOpen={open} champion />
          <p className="absolute text-center text-[10px] font-black uppercase tracking-[0.28em] text-white/70" style={{ left: thirdBox.x, top: thirdBox.y - 20, width: CARD_W }}>
            3rd place
          </p>
          <TieCard tie={thirdPlaceTie()} box={thirdBox} onOpen={open} />
        </div>
      </div>
    </section>
  );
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
}: {
  tie?: RoadTie;
  box: Box;
  onOpen: (id: string) => void;
  champion?: boolean;
}) {
  const fixture = tie?.fixture;
  const className = `absolute overflow-hidden rounded-md border text-left shadow-[0_10px_24px_rgba(0,0,0,0.35)] ${champion ? 'border-[#f5c518] bg-[#1a1406]' : 'border-white/20 bg-[#101726]'}`;
  const body = (
    <>
      <SideRow tie={tie} home />
      <div className="h-px bg-white/10" />
      <SideRow tie={tie} />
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

function SideRow({ tie, home = false }: { tie?: RoadTie; home?: boolean }) {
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
  const displayName = side?.team?.name || placeholderLabel;

  return (
    <div
      className={`flex h-[25px] items-center gap-1 px-1.5 transition-all duration-300 ${
        isWinner ? 'bg-[#f5c518]/[0.09]' : isPopulated ? 'bg-white/[0.03]' : ''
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
        title={displayName || undefined}
        className={`min-w-0 flex-1 truncate text-[9.5px] tracking-tight transition-all duration-300 ${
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
        <span className={`font-mono text-[11px] transition-colors duration-300 ${isWinner ? 'font-black text-[#f5c518]' : 'font-bold text-white/80'}`}>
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

function TrophyMark() {
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12 drop-shadow" aria-hidden="true">
      <path d="M18 8h28v10c0 10-6 18-14 20-8-2-14-10-14-20V8Z" fill="#f5c518" />
      <path d="M18 14H8c0 9 5 14 10 16M46 14h10c0 9-5 14-10 16" fill="none" stroke="#f5c518" strokeWidth="3" />
      <path d="M28 38h8l2 8H26l2-8Z" fill="#ffe27a" />
      <path d="M20 50h24v5H20z" fill="#f5c518" />
      <circle cx="32" cy="22" r="5" fill="#fff6cc" />
    </svg>
  );
}
