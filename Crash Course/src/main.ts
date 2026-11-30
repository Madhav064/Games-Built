// Entry point: load styles and start the app.

import '@fontsource-variable/fredoka';
import './ui/ui.css';
import { App } from './app';
import { GAME } from './config';

document.title = GAME.title;
new App().start();
