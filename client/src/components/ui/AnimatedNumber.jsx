// Compteur qui s'incrémente jusqu'à la valeur (et se réanime quand elle change)
import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';

export default function AnimatedNumber({ value, format = (n) => String(Math.round(n)), duration = 1.1 }) {
  const [display, setDisplay] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const controls = animate(from.current, value, {
      duration,
      ease: 'easeOut',
      onUpdate: (v) => setDisplay(v),
      onComplete: () => (from.current = value),
    });
    return () => {
      controls.stop();
      from.current = value;
    };
  }, [value, duration]);

  return <span>{format(display)}</span>;
}
