/** Slim visible steps/FAQ data for React, generated from the same route
 * copy/FAQ sources used by prerendered HTML and schema. */
import { writeFileSync } from 'node:fs';
import { routeCopy } from './route-copy.mjs';
import { routeFaqs } from './route-faqs.mjs';
const guidance = {};
for (const route of Object.keys(routeCopy)) {
  guidance[route] = { steps: routeCopy[route].steps, faqs: routeFaqs[route] || [] };
}
writeFileSync('src/data/toolGuidance.json', JSON.stringify(guidance, null, 2) + '\n');
console.log('Wrote src/data/toolGuidance.json for', Object.keys(guidance).length, 'routes');
