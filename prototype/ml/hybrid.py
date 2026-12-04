"""PPO behaviour plus business overrides: buy / hire / improve whenever the game allows. python3 ml/hybrid.py [policy_dir] [days]"""
import os, sys, numpy as np, torch
from env import CommonplaceEnv
from ppo import AC
HERE = os.path.dirname(os.path.abspath(__file__)); main = __name__ == "__main__"; pdir = os.environ.get("HYBRID_DIR") or (sys.argv[1] if main and len(sys.argv) > 1 else "out_v4"); days = int(sys.argv[2]) if main and len(sys.argv) > 2 else 60
A = CommonplaceEnv("small", 1); names = A.actions; A.close(); ix = {n: i for i, n in enumerate(names)}
net = AC(len(names) and 50, len(names)); net.load_state_dict(torch.load(os.path.join(HERE, pdir, "policy.pt"))); net.eval()
def ppo(o, m, rng):
    with torch.no_grad(): d, _ = net(torch.as_tensor(o)[None], torch.as_tensor(m)[None]); return int(d.sample())
def cash(o): return float(np.sign(o[8]) * 100 * (np.exp(4 * abs(o[8])) - 1))
def hybrid(o, m, rng):
    c = cash(o); owned = o[24] > 0
    for n in ("buy_shop", "hire", "improve"):
        if m[ix[n]] > 0 and o[3] > 0.3 and o[4] > 0.3 and (n != "buy_shop" or c >= 10000) and (n != "improve" or c >= 2500): return ix[n]
    m = m.copy(); m[ix["borrow"]] = 0 if owned or c < 1500 else m[ix["borrow"]]
    for n in ("sell_shop", "price_up", "price_down"): m[ix[n]] = 0                      # the policy never learned to run a shop: do not let it fiddle
    return ppo(o, m, rng)
if __name__ == "__main__":
    for size, money in [("large", 12000), ("city", 12000)]:
        for name, pol in [("ppo", ppo), ("ppo+business", hybrid)]:
            env = CommonplaceEnv(size, days); R, W, S = [], [], []
            for s in [40000 + i for i in range(6)]:
                o, m, _ = env.reset(s, money=money); rng = np.random.default_rng(s); tot = 0
                while True:
                    o, m, r, d, info = env.step(pol(o, m, rng)); tot += r
                    if d: break
                R.append(tot); W.append(info["worth"]); S.append(info["shops"])
            env.close(); print(f"{size:6s} ${money:<6d} {name:13s} return {np.mean(R):7.1f} ±{np.std(R):5.1f}  worth {np.mean(W):7.0f}  shops {np.mean(S):.1f}", flush=True)
