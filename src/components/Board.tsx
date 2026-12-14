/** Plateau 15×15, pions et chevalet. */
import { memo, type DragEvent, type ReactNode } from 'react';
import { LETTER_VALUES } from '../engine/letters';
import { PREMIUMS, ROW_LABELS, SIZE, coordLabel, isBlankTile } from '../engine/board';

const PREMIUM_NAMES: Record<string, string> = {
  MT: 'Mot compte triple',
  MD: 'Mot compte double',
  LT: 'Lettre compte triple',
  LD: 'Lettre compte double',
};

export interface TileProps {
  letter: string;
  blank?: boolean;
  variant?: 'new' | 'last' | 'ghost' | 'selected' | 'ok' | 'ko' | 'dragging';
  size?: 'board' | 'rack' | 'word' | 'sm';
  extra?: boolean;
}

export const Tile = memo(function Tile({ letter, blank, variant, size = 'board', extra }: TileProps) {
  const isUnassignedBlank = letter === '?';
  const value = blank || isUnassignedBlank ? null : LETTER_VALUES[letter];
  const cls = [
    'mdl-tile',
    `mdl-tile--${size}`,
    blank ? 'mdl-tile--joker' : '',
    isUnassignedBlank ? 'mdl-tile--blank' : '',
    variant ? `mdl-tile--${variant}` : '',
    extra ? 'mdl-tile--extra' : '',
  ].join(' ');
  return (
    <span className={cls} aria-hidden>
      {blank && <span className="mdl-tile__dot" />}
      <span className="mdl-tile__letter">{isUnassignedBlank ? '?' : letter}</span>
      {value !== null && <span className="mdl-tile__value">{value}</span>}
      {variant === 'ok' && <span className="mdl-tile__mark">✓</span>}
      {variant === 'ko' && <span className="mdl-tile__mark">×</span>}
    </span>
  );
});

/** Affiche un mot en pions (jokers en minuscules). */
export function TileWord({ word, size = 'sm', variant }: { word: string; size?: TileProps['size']; variant?: TileProps['variant'] }) {
  return (
    <span className="mdl-tileword" aria-label={word.toUpperCase()}>
      {[...word].map((ch, i) => (
        <Tile key={i} letter={ch.toUpperCase()} blank={isBlankTile(ch)} size={size} variant={variant} />
      ))}
    </span>
  );
}

export interface OverlayTile {
  letter: string;
  blank: boolean;
}

export interface BoardProps {
  board: string;
  provisional?: Map<number, OverlayTile>;
  ghost?: Map<number, OverlayTile>;
  lastMove?: Set<number>;
  cursor?: { index: number; dir: 'H' | 'V' } | null;
  markers?: Map<number, number>;
  zones?: { cells: number[]; rank: number; label: string; found: boolean }[];
  highlight?: Set<number>;
  onCellClick?: (i: number) => void;
  onCellDrop?: (i: number, e: DragEvent) => void;
  onProvisionalClick?: (i: number) => void;
  interactive?: boolean;
  blurred?: boolean;
  label?: string;
  size?: 'full' | 'mini';
  footer?: ReactNode;
}

export function Board({
  board,
  provisional,
  ghost,
  lastMove,
  cursor,
  markers,
  zones,
  highlight,
  onCellClick,
  onCellDrop,
  onProvisionalClick,
  interactive,
  blurred,
  label = 'Plateau',
  size = 'full',
}: BoardProps) {
  const zoneOf = new Map<number, { rank: number; found: boolean }>();
  const zoneLabels = new Map<number, string>();
  zones?.forEach((z) => {
    z.cells.forEach((c) => zoneOf.set(c, { rank: z.rank, found: z.found }));
    zoneLabels.set(Math.min(...z.cells), `${z.rank}. ${z.label}`);
  });
  const cursorRow = cursor ? Math.floor(cursor.index / SIZE) : -1;
  const cursorCol = cursor ? cursor.index % SIZE : -1;
  return (
    <div className={`mdl-board mdl-board--${size} ${blurred ? 'is-blurred' : ''}`} role="grid" aria-label={label}>
      <div className="mdl-board__corner" aria-hidden />
      {Array.from({ length: SIZE }, (_, c) => (
        <div key={`c${c}`} className={`mdl-board__coord mdl-board__coord--col ${c === cursorCol ? 'is-active' : ''}`} aria-hidden>
          {c + 1}
        </div>
      ))}
      {Array.from({ length: SIZE }, (_, r) => (
        <Row
          key={r}
          r={r}
          board={board}
          provisional={provisional}
          ghost={ghost}
          lastMove={lastMove}
          cursor={cursor}
          markers={markers}
          zoneOf={zoneOf}
          zoneLabels={zoneLabels}
          highlight={highlight}
          onCellClick={onCellClick}
          onCellDrop={onCellDrop}
          onProvisionalClick={onProvisionalClick}
          interactive={interactive}
          activeRow={r === cursorRow}
        />
      ))}
    </div>
  );
}

function Row({
  r,
  board,
  provisional,
  ghost,
  lastMove,
  cursor,
  markers,
  zoneOf,
  zoneLabels,
  highlight,
  onCellClick,
  onCellDrop,
  onProvisionalClick,
  interactive,
  activeRow,
}: Omit<BoardProps, 'zones' | 'label' | 'blurred' | 'size'> & {
  r: number;
  zoneOf: Map<number, { rank: number; found: boolean }>;
  zoneLabels: Map<number, string>;
  activeRow: boolean;
}) {
  return (
    <>
      <div className={`mdl-board__coord mdl-board__coord--row ${activeRow ? 'is-active' : ''}`} aria-hidden>
        {ROW_LABELS[r]}
      </div>
      {Array.from({ length: SIZE }, (_, c) => {
        const i = r * SIZE + c;
        const ch = board[i];
        const prov = provisional?.get(i);
        const gh = ghost?.get(i);
        const premium = PREMIUMS[i];
        const isCursor = cursor?.index === i;
        const zone = zoneOf.get(i);
        const occupied = ch !== '.';
        const coord = coordLabel(r, c, 'H');
        let content: ReactNode = null;
        let aria = `${coord}`;
        if (occupied) {
          const blank = isBlankTile(ch);
          content = <Tile letter={ch.toUpperCase()} blank={blank} variant={lastMove?.has(i) ? 'last' : undefined} />;
          aria += `, ${blank ? `joker ${ch.toUpperCase()}` : `lettre ${ch}`} posée`;
        } else if (prov) {
          content = <Tile letter={prov.letter} blank={prov.blank} variant="new" />;
          aria += `, ${prov.letter} posé ce tour`;
        } else if (gh) {
          content = <Tile letter={gh.letter} blank={gh.blank} variant="ghost" />;
          aria += `, ${gh.letter} (coup affiché)`;
        } else {
          if (premium) aria += `, ${PREMIUM_NAMES[premium].toLowerCase()}`;
          if (i === 112) aria += ', étoile';
          aria += ', vide';
        }
        const marker = markers?.get(i);
        const cls = [
          'mdl-cell',
          premium ? `mdl-cell--${premium.toLowerCase()}` : '',
          i === 112 ? 'mdl-cell--star' : '',
          isCursor ? 'is-cursor' : '',
          highlight?.has(i) ? 'is-highlight' : '',
          gh && occupied ? 'is-ghost-through' : '',
          zone ? `is-zone ${zone.found ? 'is-zone-found' : 'is-zone-missed'}` : '',
          interactive && !occupied ? 'is-interactive' : '',
        ].join(' ');
        return (
          <div
            key={c}
            role="gridcell"
            aria-label={aria}
            className={cls}
            title={!occupied && !prov && premium ? PREMIUM_NAMES[premium] : undefined}
            onClick={() => {
              if (prov && onProvisionalClick) onProvisionalClick(i);
              else onCellClick?.(i);
            }}
            onDragOver={onCellDrop && !occupied ? (e) => e.preventDefault() : undefined}
            onDrop={onCellDrop && !occupied ? (e) => onCellDrop(i, e) : undefined}
          >
            {!occupied && !prov && !gh && premium && (
              <span className="mdl-cell__label">{i === 112 ? <StarIcon /> : premium}</span>
            )}
            {!occupied && !prov && !gh && !premium && i === 112 && <StarIcon />}
            {content}
            {isCursor && !prov && (
              <span className={`mdl-cell__arrow mdl-cell__arrow--${cursor!.dir === 'H' ? 'right' : 'down'}`} aria-hidden>
                {cursor!.dir === 'H' ? '→' : '↓'}
              </span>
            )}
            {marker !== undefined && <span className="mdl-cell__marker">{marker}</span>}
            {zoneLabels.has(i) && <span className="mdl-cell__zonelabel">{zoneLabels.get(i)}</span>}
          </div>
        );
      })}
    </>
  );
}

const StarIcon = () => (
  <svg viewBox="0 0 24 24" className="mdl-star" aria-hidden>
    <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" fill="currentColor" />
  </svg>
);

export interface RackSlot {
  id: number;
  letter: string;
}

export function Rack({
  slots,
  used,
  selected,
  onSelect,
  onShuffle,
  onSort,
  extraFrom,
  label = 'Votre tirage',
  hideButtons,
  highlight,
}: {
  slots: RackSlot[];
  used?: Set<number>;
  selected?: number | null;
  onSelect?: (id: number) => void;
  onShuffle?: () => void;
  onSort?: () => void;
  /** Index à partir duquel les lettres sont « en plus » (7+1). */
  extraFrom?: number;
  label?: string;
  hideButtons?: boolean;
  highlight?: Set<number>;
}) {
  return (
    <div className="mdl-rackwrap">
      <div className="mdl-rack" role="list" aria-label={label}>
        {slots.map((s, k) => {
          const isUsed = used?.has(s.id);
          return (
            <div
              key={s.id}
              role="listitem"
              className={`mdl-rack__slot ${extraFrom !== undefined && k >= extraFrom ? 'mdl-rack__slot--extra' : ''}`}
            >
              {isUsed ? (
                <span className="mdl-rack__empty" aria-label="emplacement vide" />
              ) : (
                <button
                  type="button"
                  className="mdl-rack__tile"
                  draggable={!!onSelect}
                  aria-label={s.letter === '?' ? 'joker' : `${s.letter}, ${LETTER_VALUES[s.letter]} point${LETTER_VALUES[s.letter] > 1 ? 's' : ''}`}
                  aria-pressed={selected === s.id}
                  onClick={() => onSelect?.(s.id)}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/mdl-slot', String(s.id));
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  tabIndex={onSelect ? 0 : -1}
                >
                  <Tile letter={s.letter} size="rack" variant={selected === s.id ? 'selected' : highlight?.has(s.id) ? 'ghost' : undefined} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {!hideButtons && (onShuffle || onSort) && (
        <div className="mdl-rack__buttons">
          {onShuffle && (
            <button type="button" className="mdl-btn mdl-btn--secondary mdl-btn--md" onClick={onShuffle}>
              ⟲ Mélanger <kbd className="mdl-kbd">1</kbd>
            </button>
          )}
          {onSort && (
            <button type="button" className="mdl-btn mdl-btn--secondary mdl-btn--md" onClick={onSort}>
              A→Z Ordre alphabétique <kbd className="mdl-kbd">2</kbd>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Affichage simple d'un tirage (sans interaction). */
export function RackView({ letters, size = 'rack', extraFrom }: { letters: string; size?: TileProps['size']; extraFrom?: number }) {
  return (
    <div className={`mdl-rackview mdl-rackview--${size}`} aria-label={`Tirage ${letters.replace(/\?/g, ' joker ')}`}>
      {[...letters].map((l, i) => (
        <Tile key={i} letter={l} size={size} extra={extraFrom !== undefined && i >= extraFrom} />
      ))}
    </div>
  );
}
