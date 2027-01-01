// Three views plus face detail, sampled directly from the animated models.
// Keep these in the same format as a saved moment. Only the active scene
// decodes the points and uploads the motion texture.
import flower from './memories/flower.js';
import osk from './memories/osk.js';
import sit from './memories/sit.js';

const captures = { flower, osk, sit };
export function mural(key) { return captures[key]; }
