"""Held-out comparison on seeds never used in training, by town size and starting money. python3 ml/evaluate.py [policy_dir] [days]"""
import json, os, sys, numpy as np, torch
from env import CommonplaceEnv, random_policy, scripted_policy
from ppo import AC
HERE = os.path.dirname(os.path.abspath(__file__)); pdir = sys.argv[1] if len(sys.argv) > 1 else "out"; days = int(sys.argv[2]) if len(sys.argv) > 2 else 60
A = CommonplaceEnv("small", 1); names = A.actions; od, na = A.obs_dim, A.n_actions; A.close()
net = AC(od, na); net.load_state_dict(torch.load(os.path.join(HERE, pdir, "policy.pt"))); net.eval()
def ppo(o, m, rng):
    with torch.no_grad(): d, _ = net(torch.as_tensor(o)[None], torch.as_tensor(m)[None]); return int(d.sample())
pols = [("random", random_policy), ("scripted", lambda o, m, r: scripted_policy(o, m, r, names)), ("ppo", ppo)]
cells = [("hamlet", 250), ("small", 250), ("small", 6000), ("large", 250), ("city", 250)]; res = {}; seeds = [40000 + i for i in range(8)]
print(f"{'town / start money':20s}" + "".join(f"{n:>26s}" for n, _ in pols), flush=True)
for size, money in cells:
    line = f"{size + ' $' + str(money):20s}"; res[f"{size}_{money}"] = {}
    for name, pol in pols:
        env = CommonplaceEnv(size, days); R, W, S = [], [], []
        for s in seeds:
            o, m, _ = env.reset(s, money=money); rng = np.random.default_rng(s); tot = 0
            while True:
                o, m, r, d, info = env.step(pol(o, m, rng)); tot += r
                if d: break
            R.append(tot); W.append(info["worth"]); S.append(info.get("shops", 0))
        env.close(); res[f"{size}_{money}"][name] = {"return": float(np.mean(R)), "sd": float(np.std(R)), "worth": float(np.mean(W)), "shops_owned_at_end": float(np.mean(S))}
        line += f"{np.mean(R):8.1f} ±{np.std(R):5.1f} ${np.mean(W):6.0f} s{np.mean(S):.1f}  "
    print(line, flush=True)
json.dump(res, open(os.path.join(HERE, pdir, "evaluation.json"), "w"), indent=1)
