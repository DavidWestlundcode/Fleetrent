import type { TruckId } from '@/lib/truck-training/trucks';

/*
 * Side views of the truck types, drawn in one style so that someone who only knows a truck by
 * sight can find it: where the driver walks, stands or sits, and how high the load goes.
 * viewBox 0 0 120 72, ground at y = 66. Colours and the lift on selection: globals.css `.truck-*`.
 */

/** Wheel with a hub hole. */
const wheel = (x: number, y: number, r: number) => {
  const h = r * 0.36;
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0ZM${x - h} ${y}a${h} ${h} 0 1 1 ${2 * h} 0a${h} ${h} 0 1 1 ${-2 * h} 0Z`;
};

/** Goods on a pallet; `y` is the top of the forks. */
function Load({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const block = (left: number) => `M${left} ${y - 3}h4v3h-4z`;
  return (
    <>
      <rect className="truck-goods" x={x + 2} y={y - 5 - h} width={w - 4} height={h} rx={1.5} />
      <path className="truck-forks" d={`M${x} ${y - 5}h${w}v2h-${w}z${block(x)}${block(x + w / 2 - 2)}${block(x + w - 4)}`} />
    </>
  );
}

/** `limbs` is torso and legs, `arm` the arm to the controls. */
function Driver({ x, y, limbs, arm }: { x: number; y: number; limbs: string; arm: string }) {
  return (
    <g className="truck-driver">
      <circle cx={x} cy={y} r={4.6} />
      <path className="truck-limbs" d={limbs} />
      <path className="truck-arm" d={arm} />
    </g>
  );
}

const walking = <Driver x={12} y={17} limbs="M12 27L13 43M13 43L7 63M13 43L20 53L20 63" arm="M13 28L26 36" />;

const ICONS: Record<TruckId, React.ReactNode> = {
  a2: (
    <>
      {walking}
      <path className="truck-bar" d="M27 35.5L46 48" />
      <path className="truck-mast" d="M59 5h3.4v57H59zM65 5h2.4v57H65z" />
      <path className="truck-body" fillRule="evenodd" d={`M46 37H54a3 3 0 0 1 3 3V60H111V63H57V62H43V40a3 3 0 0 1 3-3Z`} />
      <path className="truck-body" fillRule="evenodd" d={wheel(50, 62, 4) + wheel(105, 63, 3)} />
      <g className="truck-lift">
        <path className="truck-forks" d="M69 26h3.2v14H112v3.2H69z" />
        <Load x={76} y={40} w={34} h={17} />
      </g>
    </>
  ),
  a3: (
    <>
      <Driver x={25} y={12} limbs="M25 22V38M25 38L24 56" arm="M26 23L38 32" />
      <path className="truck-body" d="M10 33a2 2 0 0 1 4 0V57H39V62H12a2 2 0 0 1-2-2Z" />
      <path className="truck-bar" d="M43 36L37 31" />
      <path className="truck-body" d="M39 39a4 4 0 0 1 4-4H53a5 5 0 0 1 5 5V62H39Z" />
      <path className="truck-body" fillRule="evenodd" d={wheel(48, 62, 4) + wheel(105, 62.5, 3.5)} />
      <g className="truck-lift truck-lift-low">
        <path className="truck-forks" d="M58 56h54v3.4H58z" />
        <Load x={68} y={56} w={42} h={20} />
      </g>
    </>
  ),
  a4: (
    <>
      {walking}
      <path className="truck-bar" d="M27 35.5L49 50" />
      <path className="truck-body" d="M45 47a4 4 0 0 1 4-4H58a5 5 0 0 1 5 5V62H45Z" />
      <path className="truck-body" fillRule="evenodd" d={wheel(53, 62, 4) + wheel(105, 62.5, 3.5)} />
      <g className="truck-lift truck-lift-low">
        <path className="truck-forks" d="M63 56h49v3.4H63z" />
        <Load x={70} y={56} w={40} h={20} />
      </g>
    </>
  ),
  b1: (
    <>
      <Driver x={43} y={19} limbs="M42 28L39 42M39 42L53 44" arm="M43 29L55 35" />
      <path className="truck-bar truck-bar-thin" d="M28 9L24 34M63 9L70 46M62 46L56 34" />
      <path className="truck-body" d="M12 42a8 8 0 0 1 8-8H35l5 11H70a3 3 0 0 1 3 3V58H15a3 3 0 0 1-3-3ZM23 7H66a1.6 1.6 0 0 1 0 3.2H23a1.6 1.6 0 0 1 0-3.2Z" />
      <path className="truck-body" fillRule="evenodd" d={wheel(25, 59.5, 6.5) + wheel(60, 58.5, 7.5)} />
      <path className="truck-mast" d="M75 4h3.4v58H75zM80.5 4h2.4v58h-2.4z" />
      <g className="truck-lift">
        <path className="truck-forks" d="M84.5 34h3.2v14H117v3.2H84.5z" />
        <Load x={90} y={48} w={26} h={17} />
      </g>
    </>
  ),
  b2: (
    <>
      <Driver x={28} y={13} limbs="M28 23V48" arm="M29 24L43 33" />
      <path className="truck-mast" d="M57 3h3.4v59H57zM63 3h2.4v59H63z" />
      <path className="truck-body" d="M10 26a2 2 0 0 1 4 0V50H42V38a4 4 0 0 1 4-4H55V60H111V63H55V62H12a2 2 0 0 1-2-2Z" />
      <path className="truck-body" fillRule="evenodd" d={wheel(24, 61, 5) + wheel(105, 63, 3)} />
      <g className="truck-lift">
        <path className="truck-forks" d="M67 16h3.2v14H111v3.2H67z" />
        <Load x={75} y={30} w={34} h={15} />
      </g>
    </>
  ),
  b3: (
    <>
      <Driver x={31} y={18} limbs="M31 27V37" arm="M32 28L42 34" />
      <path className="truck-bar truck-bar-thin" d="M17 8V38M48 8V38" />
      <path className="truck-mast" d="M56 49H70v3H56zM70 2h3.4v54H70zM76 2h2.4v54H76z" />
      <path className="truck-body" d="M12 41a3 3 0 0 1 3-3H52a4 4 0 0 1 4 4V56H106v5H56v1H15a3 3 0 0 1-3-3ZM13 6H51a1.6 1.6 0 0 1 0 3.2H13a1.6 1.6 0 0 1 0-3.2Z" />
      <path className="truck-body" fillRule="evenodd" d={wheel(24, 61, 5) + wheel(100, 60.5, 5.5)} />
      <g className="truck-lift">
        <path className="truck-forks" d="M80 14h3.2v14H117v3.2H80z" />
        <Load x={88} y={28} w={28} h={14} />
      </g>
    </>
  ),
  c: (
    <>
      <path className="truck-mast" d="M8 35L12 29L78 8L80 13L14 41Z" />
      <path className="truck-body" fillRule="evenodd" d="M6 44a3 3 0 0 1 3-3H29V25a3 3 0 0 1 3-3H42a3 3 0 0 1 3 3V41H62a4 4 0 0 1 4 4V54H6ZM33 26V34H41V26Z" />
      <path className="truck-body" fillRule="evenodd" d={wheel(18, 55.5, 10) + wheel(54, 55.5, 10)} />
      <g className="truck-lift truck-lift-low">
        <path className="truck-goods" d="M66 21H117V45H66z" />
        <path className="truck-forks" d="M77 10h4v7H117v3H66V17H77zM66 21H117V23H66zM66 43H117V45H66zM66 23h2.2V43H66zM114.8 23H117V43h-2.2zM76 25h1.8V41H76zM84 25h1.8V41H84zM92 25h1.8V41H92zM100 25h1.8V41H100zM107.5 25h1.8V41h-1.8z" />
      </g>
    </>
  ),
  d1: (
    <>
      <Driver x={77} y={19} limbs="M76 28L74 42M74 42L86 44" arm="M77 29L89 34" />
      <path className="truck-bar truck-bar-thin" d="M95 40L90 32" />
      <path className="truck-mast" d="M52 54H60v2.6H52z" />
      <path className="truck-body" d="M60 49a4 4 0 0 1 4-4V30a1.8 1.8 0 0 1 3.6 0V45H82l3-6H101a8 8 0 0 1 8 8V58H60ZM6 50H52V54.5H6z" />
      <path className="truck-body" fillRule="evenodd" d={wheel(71, 59, 7) + wheel(100, 60, 6) + wheel(15, 60.5, 5.5) + wheel(43, 60.5, 5.5)} />
      <g className="truck-lift truck-lift-low">
        <path className="truck-goods" d="M10.5 27H27.5a1.5 1.5 0 0 1 1.5 1.5V48.5H9V28.5a1.5 1.5 0 0 1 1.5-1.5ZM32.5 35H46.5a1.5 1.5 0 0 1 1.5 1.5V48.5H31V36.5a1.5 1.5 0 0 1 1.5-1.5Z" />
      </g>
    </>
  ),
  d2: (
    <>
      <path className="truck-mast" d="M38 43H60v3H56V48H42V46H38z" />
      <path className="truck-body" fillRule="evenodd" d="M28 48H84V16a4 4 0 0 1 4-4H104a5 5 0 0 1 4.8 3.6L113 32V48.3A2 2 0 0 1 114 50V55H28ZM88.5 17V31H107.8L104.3 17Z" />
      <path className="truck-body" fillRule="evenodd" d={wheel(100, 57, 9) + wheel(47, 57, 9)} />
      <g className="truck-lift truck-lift-low">
        <path className="truck-goods" d="M3 9H74V38H3z" />
        <path className="truck-forks" d="M3 38H74V41.5H3z" />
      </g>
    </>
  ),
};

export default function TruckIcon({ id, className = '' }: { id: TruckId; className?: string }) {
  return (
    <svg viewBox="0 0 120 72" width={120} height={72} aria-hidden="true" focusable="false" className={className}>
      {ICONS[id]}
    </svg>
  );
}
