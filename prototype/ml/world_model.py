"""A learned world model of Commonplace: collect transitions from the real sim, fit an ensemble that predicts the next state of the
player AND the town, then (1) score it against held-out real episodes and (2) run whole episodes inside it ("dreaming").
python3 ml/world_model.py --episodes 120"""
import argparse, json, os, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, torch, torch.nn as nn
from env import CommonplaceEnv, random_policy, scripted_policy

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
GROUPS = {"needs": range(3, 8), "money": range(8, 10), "job": range(10, 18), "skills": range(18, 25), "business": range(27, 33), "town": range(36, 50)}

def collect(pol_fn, seeds, days, workers=4):
    def run(args):
        i, seed = args; env = CommonplaceEnv("small", days); rng = np.random.default_rng(seed + 7); pol = pol_fn(i, rng)
        o, m, _ = env.reset(seed); ep = []; prev = 0
        while True:
            a = pol(o, m, rng); o2, m2, r, d, info = env.step(a); dt = info["minutes"] - prev; prev = info["minutes"]; ep.append((o, a, o2, r, dt, m2)); o, m = o2, m2
            if d: break
        env.close(); return ep
    with ThreadPoolExecutor(workers) as ex: return list(ex.map(run, list(enumerate(seeds))))

def make_policies(A, path=None):
    import torch
    from ppo import AC
    path = path or os.path.join(OUT, "policy.pt"); net = None
    if os.path.exists(path):
        net = AC(52 - 2, len(A)); net.load_state_dict(torch.load(path)); net.eval()
    def ppo_pol(eps):
        def f(o, m, rng):
            if rng.random() < eps: return int(rng.choice(np.flatnonzero(m)))
            with torch.no_grad(): d, _ = net(torch.as_tensor(o)[None], torch.as_tensor(m)[None]); return int(d.sample())
        return f
    def pick(i, rng):
        k = i % 5
        if k in (0, 1): return random_policy
        if k == 2: return lambda o, m, r: scripted_policy(o, m, r, A) if r.random() > 0.15 else random_policy(o, m, r)
        return ppo_pol(0.1) if net is not None else random_policy
    return pick, net

class Ensemble(nn.Module):
    def __init__(self, od, na, k=5, h=256):
        super().__init__(); self.k, self.od, self.na = k, od, na
        self.nets = nn.ModuleList([nn.Sequential(nn.Linear(od + na, h), nn.SiLU(), nn.Linear(h, h), nn.SiLU(), nn.Linear(h, od + 1 + 1 + na)) for _ in range(k)])
    def forward(self, o, a, j=None):
        x = torch.cat([o, torch.nn.functional.one_hot(a, self.na).float()], -1)
        return [self.nets[i](x) for i in range(self.k)] if j is None else self.nets[j](x)

def flatten(eps):
    O, A, O2, R, DT, M2 = [], [], [], [], [], []
    for ep in eps:
        for (o, a, o2, r, dt, m2) in ep: O.append(o); A.append(a); O2.append(o2); R.append(r); DT.append(dt); M2.append(m2)
    return [np.array(x, np.float32) for x in (O, O2, R, DT, M2)] + [np.array(A, np.int64)]

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--episodes", type=int, default=120); ap.add_argument("--test", type=int, default=24); ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--epochs", type=int, default=60); ap.add_argument("--dreams", type=int, default=16); ap.add_argument("--unroll", type=int, default=0, help="finetune with K-step rollouts of the model's own predictions"); ap.add_argument("--policy", default=None); ap.add_argument("--tag", default=""); a = ap.parse_args(); torch.manual_seed(0); torch.set_num_threads(4)
    env0 = CommonplaceEnv("small", 2); A = env0.actions; od = env0.obs_dim; env0.close(); pick, net = make_policies(A, a.policy)
    t0 = time.time(); tr = collect(pick, [100 + i for i in range(a.episodes)], a.days); te = collect(pick, [20000 + i for i in range(a.test)], a.days)
    print(f"collected {sum(map(len, tr))} train / {sum(map(len, te))} test transitions in {time.time()-t0:.0f}s (policy {'PPO+random+scripted' if net else 'random+scripted'})", flush=True)
    O, O2, R, DT, M2, Ac = flatten(tr); Ot, O2t, Rt, DTt, M2t, At = flatten(te)
    D = O2 - O; dmu, dsd = D.mean(0), D.std(0) + 1e-4; rmu, rsd = R.mean(), R.std() + 1e-6; tsd = np.log1p(DT).std() + 1e-6; tmu = np.log1p(DT).mean()
    def prep(O, O2, R, DT, M2, Ac):
        return [torch.as_tensor(x) for x in (O, (O2 - O - dmu) / dsd, (R - rmu) / rsd, (np.log1p(DT) - tmu) / tsd, M2, Ac)]
    TR, TE = prep(O, O2, R, DT, M2, Ac), prep(Ot, O2t, Rt, DTt, M2t, At)
    model = Ensemble(od, len(A)); opts = [torch.optim.Adam(n.parameters(), 1e-3, weight_decay=1e-5) for n in model.nets]; N = len(TR[0]); bce = nn.BCEWithLogitsLoss()
    def loss_fn(out, y):
        return ((out[:, :od] - y[1]) ** 2).mean() + 0.3 * ((out[:, od] - y[2]) ** 2).mean() + 0.3 * ((out[:, od + 1] - y[3]) ** 2).mean() + 0.3 * bce(out[:, od + 2:], y[4])
    for ep in range(a.epochs):
        for j in range(model.k):
            idx = torch.randint(0, N, (N,)); tot = 0
            for s in range(0, N, 512):
                b = idx[s:s + 512]; out = model(TR[0][b], TR[5][b], j); l = loss_fn(out, [x[b] for x in TR]); opts[j].zero_grad(); l.backward(); opts[j].step(); tot += l.item()
        if ep % 10 == 9 or ep == 0:
            with torch.no_grad(): tl = np.mean([loss_fn(model(TE[0], TE[5], j), TE).item() for j in range(model.k)])
            print(f"epoch {ep+1} train {tot / (N / 512):.3f} test {tl:.3f}", flush=True)
    if a.unroll:
        K = a.unroll; sd_t = torch.as_tensor(np.concatenate([O, O2]).std(0) + 1e-3); dmu_t, dsd_t = torch.as_tensor(dmu), torch.as_tensor(dsd)
        def windows(eps):
            W = []
            for ep in eps:
                if len(ep) < K: continue
                o = np.array([x[0] for x in ep], np.float32); a_ = np.array([x[1] for x in ep], np.int64); o2 = np.array([x[2] for x in ep], np.float32)
                for i in range(0, len(ep) - K + 1, 2): W.append((o[i], a_[i:i + K], o2[i:i + K]))
            return W
        W = windows(tr); Wt = windows(te); print(f"unroll {K}: {len(W)} windows", flush=True)
        def unroll_loss(j, batch):
            o = torch.as_tensor(np.array([b[0] for b in batch])); acts = torch.as_tensor(np.array([b[1] for b in batch])); real = torch.as_tensor(np.array([b[2] for b in batch])); tot = 0
            for k in range(K):
                out = model(o, acts[:, k], j); o = o + out[:, :od] * dsd_t + dmu_t; tot = tot + (((o - real[:, k]) / sd_t) ** 2).mean()
            return tot / K
        opts2 = [torch.optim.Adam(n.parameters(), 3e-4) for n in model.nets]
        for ep in range(max(8, a.epochs // 3)):
            for j in range(model.k):
                perm = np.random.permutation(len(W)); tot = 0; cnt = 0
                for s0 in range(0, len(perm), 256):
                    b = [W[i] for i in perm[s0:s0 + 256]]; l = unroll_loss(j, b); lo = loss_fn(model(TR[0][:256], TR[5][:256], j), [x[:256] for x in TR]); (l + 0.3 * lo).backward(); nn.utils.clip_grad_norm_(model.nets[j].parameters(), 1.0); opts2[j].step(); opts2[j].zero_grad(); tot += l.item(); cnt += 1
            if ep % 4 == 3:
                with torch.no_grad(): tl = np.mean([unroll_loss(j, Wt[:512]).item() for j in range(model.k)])
                print(f"unroll epoch {ep+1} train {tot / cnt:.3f} test {tl:.3f}", flush=True)
    torch.save({"model": model.state_dict(), "dmu": dmu, "dsd": dsd, "rmu": rmu, "rsd": rsd, "tmu": tmu, "tsd": tsd}, os.path.join(OUT, f"world_model{a.tag}.pt"))

    # ---------- 1. one-step accuracy against held-out real transitions ----------
    def predict(o, a_, noise=0.0, j=None):
        with torch.no_grad():
            outs = model(o, a_); out = torch.stack(outs).mean(0) if j is None else outs[j]
        d = out[:, :od].numpy() * dsd + dmu; return d, out[:, od].numpy() * rsd + rmu, np.expm1(out[:, od + 1].numpy() * tsd + tmu), torch.sigmoid(out[:, od + 2:]).numpy()
    d_p, r_p, t_p, m_p = predict(TE[0], TE[5]); d_t = O2t - Ot; rep = {"one_step": {}, "rollout": {}, "dream": {}}
    for g, ix in GROUPS.items():
        ix = list(ix); e_m = ((d_p[:, ix] - d_t[:, ix]) ** 2).mean(); e_0 = ((d_t[:, ix]) ** 2).mean(); rep["one_step"][g] = {"mse_model": float(e_m), "mse_persist": float(e_0), "ratio": float(e_m / (e_0 + 1e-12))}
    rep["one_step"]["reward_corr"] = float(np.corrcoef(r_p, Rt)[0, 1]); rep["one_step"]["minutes_corr"] = float(np.corrcoef(np.log1p(t_p.clip(0)), np.log1p(DTt))[0, 1])
    rep["one_step"]["mask_accuracy"] = float(((m_p > 0.5) == (M2t > 0.5)).mean())

    # ---------- 2. open-loop rollouts: the model replays the real action sequence ----------
    sd = np.concatenate([O, O2]).std(0) + 1e-3
    def rollout(ep, H, start):
        o = torch.as_tensor(ep[start][0])[None]
        for k in range(H):
            d, _, _, _ = predict(o, torch.as_tensor([ep[start + k][1]])); o = o + torch.as_tensor(d, dtype=torch.float32)
        real = ep[start + H - 1][2]; return np.abs(o.numpy()[0] - real) / sd, np.abs(ep[start][0] - real) / sd
    for H in (1, 5, 20, 60):
        em, ep0 = [], []
        for ep in te:
            if len(ep) < H + 1: continue
            for st in range(0, len(ep) - H, max(1, (len(ep) - H) // 4)): m_, p_ = rollout(ep, H, st); em.append(m_); ep0.append(p_)
        em, ep0 = np.mean(em, 0), np.mean(ep0, 0)
        rep["rollout"][f"H{H}"] = {g: {"model": float(em[list(ix)].mean()), "persist": float(ep0[list(ix)].mean())} for g, ix in GROUPS.items()}

    # ---------- 3. dreaming: play whole episodes inside the model with a policy, compare with the real thing ----------
    from ppo import AC
    def dream(policy, seed, days, noise=0.35):
        rng = np.random.default_rng(seed); real = CommonplaceEnv("small", days); o, m, _ = real.reset(seed); real.close()
        o = torch.as_tensor(o)[None]; mask = m; t = 0.0; R = 0.0; traj = []
        while t < days * 1440:
            a_ = policy(o[0].numpy(), mask, rng); j = int(rng.integers(model.k)); d, r, dt, mk = predict(o, torch.as_tensor([a_]), j=j)
            d = d + rng.normal(0, 1, d.shape) * dsd * noise * 0.5; o = o + torch.as_tensor(d, dtype=torch.float32); R += float(r[0]); t += float(max(5, dt[0])); mask = (mk[0] > 0.5).astype(np.float32); mask[0] = 1
            traj.append(o[0, [3, 4, 5, 6, 7, 8]].numpy().copy())
        return R, np.array(traj)
    def real_ep(policy, seed, days):
        env = CommonplaceEnv("small", days); rng = np.random.default_rng(seed); o, m, _ = env.reset(seed); R = 0; tr_ = []
        while True:
            a_ = policy(o, m, rng); o, m, r, d, info = env.step(a_); R += r; tr_.append(o[[3, 4, 5, 6, 7, 8]].copy())
            if d: break
        env.close(); return R, np.array(tr_)
    pols = {"random": random_policy, "scripted": lambda o, m, r: scripted_policy(o, m, r, A)}
    if net is not None:
        def ppo_pol(o, m, rng):
            with torch.no_grad(): d, _ = net(torch.as_tensor(o)[None], torch.as_tensor(m)[None]); return int(d.sample())
        pols["ppo"] = ppo_pol
    for name, pol in pols.items():
        seeds = [30000 + i for i in range(a.dreams)]
        with ThreadPoolExecutor(4) as ex: real = list(ex.map(lambda s: real_ep(pol, s, a.days), seeds))
        dr = [dream(pol, s, a.days) for s in seeds]
        rr, dd = np.array([x[0] for x in real]), np.array([x[0] for x in dr])
        nm = lambda tr_: np.mean([t_[:, :5].mean() for t_ in tr_])
        rep["dream"][name] = {"real_return": float(rr.mean()), "real_std": float(rr.std()), "dream_return": float(dd.mean()), "dream_std": float(dd.std()),
                              "real_wellbeing": float(nm([x[1] for x in real]) * 100), "dream_wellbeing": float(nm([x[1] for x in dr]) * 100)}
        print(name, json.dumps(rep["dream"][name]), flush=True)
    rep["data"] = {"train_transitions": int(N), "test_transitions": int(len(TE[0])), "episodes": a.episodes, "ensemble": model.k}
    json.dump(rep, open(os.path.join(OUT, f"world_model_report{a.tag}.json"), "w"), indent=1); print(json.dumps(rep["one_step"], indent=1))

if __name__ == "__main__": main()
