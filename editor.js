// Modo Editor ZacFurniture — ponto de entrada. Os módulos ficam na pasta editor/.
import { load } from './editor/ed-state.js';
import { rebuild, resize } from './editor/ed-scene.js';
import './editor/ed-interact.js';
import './editor/ed-ui.js';
import { applyMode } from './editor/ed-interact.js';
load();
applyMode();
rebuild();
resize();
