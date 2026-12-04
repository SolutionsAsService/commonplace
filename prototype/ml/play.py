"""Watch the trained agent play one episode and print what it does. python3 ml/play.py [seed] [days]"""
import sys, os, collections
import numpy as np, torch
from env import CommonplaceEnv
from ppo import AC
seed = int(sys.argv[1]) if len(sys.argv) > 1 else 42; days = int(sys.argv[2]) if len(sys.argv) > 2 else 30
env = CommonplaceEnv("small", days); net = AC(env.obs_dim, env.n_actions); net.load_state_dict(torch.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.environ.get("POLICY_DIR", "out"), "policy.pt"))); net.eval()
o, m, _ = env.reset(seed); R = 0; cnt = collections.Counter(); bad = collections.Counter(); day = -1; n = 0
while True:
    with torch.no_grad(): d, _ = net(torch.as_tensor(o)[None], torch.as_tensor(m)[None]); a = int(d.probs.argmax() if n % 7 else d.sample())
    o, m, r, done, info = env.step(a); R += r; n += 1; cnt[env.actions[a]] += 1; bad[env.actions[a]] += (not info["ok"])
    if info["minutes"] // 1440 != day:
        day = info["minutes"] // 1440
        if day % 5 == 0: print(f"day {day:2d}  worth {info['worth']:7.0f}  needs {[round(x*100) for x in o[3:8]]}  shops {round(o[24]*3)}  debt-signal {o[9]:.2f}")
    if done: break
print(f"return {R:.1f}  net worth change {info['worth']:.0f}  steps {n}"); print("actions:", ", ".join(f"{k} {v}" + (f" ({bad[k]} refused)" if bad[k] else "") for k, v in cnt.most_common()))
