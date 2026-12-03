// In-run HUD: pause button, stage progress + timer, and a mini skeleton that marks broken bones.

import type { Run } from '../game/run';
import { $, esc, html, onTap } from './dom';
import { icon } from './icons';
import { muteButton } from './parts';

// Mini skeleton: [part, x1, y1, x2, y2] in a 28x40 box.
const BONES: [string, number, number, number, number][] = [
  ['torso', 14, 11, 14, 23],
  ['upperArmB', 14, 13, 8, 19], ['lowerArmB', 8, 19, 6, 25],
  ['upperArmF', 14, 13, 20, 19], ['lowerArmF', 20, 19, 22, 25],
  ['thighB', 14, 24, 10, 31], ['shinB', 10, 31, 9, 38],
  ['thighF', 14, 24, 18, 31], ['shinF', 18, 31, 19, 38],
];

export class Hud {
  private root = document.getElementById('hud')!;
  private fill!: HTMLElement;
  private time!: HTMLElement;
  private count!: HTMLElement;
  private pill!: HTMLElement;
  private lastBroken = -1;

  constructor(private readonly onPause: () => void) {}

}
