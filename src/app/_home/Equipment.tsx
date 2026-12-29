import TruckIcon from '@/components/public/TruckIcon';
import s from './home.module.css';

// Use the same side elevation, ground level and palette as the truck selector.
export default function Equipment() {
  return (
    <div className={s.drawings} data-drawings aria-hidden>
      <div className={s.floor} />
      <div data-vehicle>
        <TruckIcon id="b1" />
      </div>
      <div data-vehicle>
        <svg viewBox="0 0 120 72" fill="currentColor">
          <rect x="7" y="52" width="60" height="14" rx="7" />
          <path d="M14 59h46" stroke="white" strokeWidth="7" strokeLinecap="round" />
          {[15, 26, 37, 48, 59].map(x => <circle key={x} cx={x} cy="59" r="2.7" />)}
          <path d="M12 48h48v3H12zM4 36q0-6 6-6h17v6h31v10H7q-3 0-3-3Z" />
          <path opacity=".13" d="M30 13H46L53 36H30Z" />
          <path d="M30 36V13h16l8 23M27 12h21M42 13v23" stroke="currentColor" fill="none" strokeWidth="3" strokeLinejoin="round" />
          <g data-boom fill="var(--color-brand)">
            <path d="M55 38 71 8Q72 5 75 6L100 19L97 23 76 16 61 43Z" />
            <path d="M96 16 100 15 110 51 106 54Z" />
            <path d="m86 52 15 1 4-6q11 0 10 8c0 11-16 13-22 8Z" />
            <path d="m65 35 13-20m22 13 9 3 3 16" stroke="var(--color-brand)" fill="none" strokeWidth="1.5" />
            <circle cx="97" cy="20" r="1.3" fill="white" />
          </g>
          <path d="M10 37h10m-10 3h10" stroke="white" strokeWidth="1.4" />
        </svg>
      </div>
      <div data-vehicle>
        <svg viewBox="0 0 120 72" fill="currentColor">
          <path d="M22 48h71v10H22zM26 44h64v3H26Z" />
          {[33, 82].map(x => <circle key={x} cx={x} cy="60" r="4.3" fill="white" stroke="currentColor" strokeWidth="3.3" />)}
          <g fill="none" stroke="var(--color-brand)" strokeWidth="3.3" data-scissors>
            <path d="m33 43 48-12-48-12" />
            <path opacity=".65" d="M81 43 33 31l48-12" />
          </g>
          <g data-cage>
            <path d="M21 15h79v4H21z" />
            <path d="M24 15V3h74v12M24 9h74M45 3v12M73 3v12" fill="none" stroke="currentColor" strokeWidth="1.7" />
          </g>
        </svg>
      </div>
    </div>
  );
}
