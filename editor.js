// Modo Editor ZacFurniture — ponto de entrada. Os módulos ficam na pasta editor/.
import { load } from './ed-state.js';
import { rebuild, resize } from './ed-scene.js';
import './ed-interact.js';
import './ed-ui.js';
import { applyMode } from './ed-interact.js';
load();
applyMode();
rebuild();
resize();
