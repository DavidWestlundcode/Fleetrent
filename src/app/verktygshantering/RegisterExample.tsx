'use client';

import { useState } from 'react';
import { Disc, Drill, Gauge, Hammer } from 'lucide-react';
import styles from './tools.module.css';

// A short, fictional inventory to illustrate the same project filter as /verktyg/lista.
const tools = [
  { number: '042', name: 'Borrmaskin', icon: Drill, place: 'Sjöskolan', person: 'Mia Berg' },
  { number: '058', name: 'Kapmaskin', icon: Disc, place: 'Servicebil 2', person: 'Joel Ed' },
  { number: '073', name: 'Bilningshammare', icon: Hammer, place: 'Sjöskolan', person: 'Ali Ek' },
  { number: '091', name: 'Kompressor', icon: Gauge, place: 'Förrådet', person: '–' },
];

export default function RegisterExample() {
  const [projectOnly, setProjectOnly] = useState(false);
  const rows = projectOnly ? tools.filter(tool => tool.place === 'Sjöskolan') : tools;

  return (
    <div className={styles.sample}>
      <div className={styles.filters} role="group" aria-label="Filtrera exempelregistret">
        <button type="button" aria-pressed={!projectOnly} onClick={() => setProjectOnly(false)}>Alla verktyg</button>
        <button type="button" aria-pressed={projectOnly} onClick={() => setProjectOnly(true)}>Sjöskolan</button>
      </div>
      <table>
        <caption className="sr-only">Exempel ur verktygsregistret</caption>
        <thead>
          <tr><th scope="col">Verktyg</th><th scope="col">Plats</th><th scope="col">Ansvarig</th></tr>
        </thead>
        <tbody>
          {rows.map(({ number, name, icon: Icon, place, person }) => (
            <tr key={number}>
              <th scope="row">
                <span className="flex items-center gap-3">
                  <Icon size={20} strokeWidth={1.6} aria-hidden />
                  <span>{name}<span className={styles.toolNumber}>{number}</span></span>
                </span>
              </th>
              <td>{place}</td>
              <td>{person}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p role="status">{rows.length} verktyg {projectOnly ? 'kvar på Sjöskolan' : 'i exempelregistret'}</p>
    </div>
  );
}
