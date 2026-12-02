import './style.css';
// @ts-ignore: el motor es JS tipado a medias (// @ts-nocheck)
import { startGame } from './game';

type Save = { best: number; bestKills: number; runs: number };
const KEY = 'ws-save.v1';

function load(): Save {
  try {
    return { best: 0, bestKills: 0, runs: 0, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { best: 0, bestKills: 0, runs: 0 };
  }
}

const canvas = document.getElementById('canvas') as HTMLCanvasElement;
startGame(canvas, load(), (s: Save) => {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sin almacenamiento */ }
});
