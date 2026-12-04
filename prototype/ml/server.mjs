// JSON-lines server: one line in, one line out. {cmd:'reset',seed,size,days} | {cmd:'step',a} | {cmd:'info'}
import readline from 'node:readline';
import { MacroEnv, ACTIONS, OBS_DIM } from './env.mjs';
const rl = readline.createInterface({ input: process.stdin }); let env = null;
for await (const line of rl) {
  let q; try { q = JSON.parse(line); } catch (e) { console.log(JSON.stringify({ error: 'bad json' })); continue; }
  try {
    if (q.cmd === 'info') console.log(JSON.stringify({ actions: ACTIONS, obs_dim: OBS_DIM }));
    else if (q.cmd === 'reset') { env = new MacroEnv({ size: q.size, days: q.days, theme: q.theme, money: q.money }); console.log(JSON.stringify(env.reset(q.seed))); }
    else if (q.cmd === 'step') console.log(JSON.stringify(env.step(q.a)));
    else console.log(JSON.stringify({ error: 'unknown cmd' }));
  } catch (e) { console.log(JSON.stringify({ error: String(e && e.stack || e) })); }
}
