"""校核 GameConfig json：曲线复算、数值自洽、Boss 血量、证分算例。

所有函数以「秒」为输入，配置里的控制点也用秒。
用法： python tools/validate_config.py Config/game_config.v0.1.json
"""
import json
import sys


def lerp(x, pts):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return pts[-1][1]


def main(path):
    cfg = json.load(open(path, encoding="utf-8"))
    c = cfg["curves"]
    hp = lambda s: c["hp_base"] * c["hp_growth"] ** (s / 60)
    n = lambda s: lerp(s, c["n_points"])
    ttk = lambda s: lerp(s, c["ttk_points"])
    lam = lambda s: n(s) / ttk(s)
    dps = lambda s: lam(s) * hp(s)

    fails = []
    for w in cfg["waves"]:
        if abs(w["n"] - n(w["t"])) > 1:
            fails.append("wave t=%s N 表内%s 复算%.1f" % (w["t"], w["n"], n(w["t"])))
        if abs(w["dps_req"] - dps(w["t"])) > dps(w["t"]) * 0.01:
            fails.append("wave t=%s DPS 表内%s 复算%.0f" % (w["t"], w["dps_req"], dps(w["t"])))

    total_sec = cfg["session"]["main_round_sec"]
    steps = total_sec * 10          # 0.1 秒步长
    dt = total_sec / steps
    kills = sum((lam(k * dt) + lam((k + 1) * dt)) / 2 * dt for k in range(steps))
    xp = kills * c["xp_per_kill"]
    lvl, cum, need = 1, 0.0, c["level_threshold_base"]
    while xp >= cum + need:
        cum += need
        lvl += 1
        need = c["level_threshold_base"] * c["level_threshold_growth"] ** (lvl - 1)

    boss = cfg["boss"]
    boss_hp = round(dps(boss["spawn_sec"]) * boss["effective_window_sec"] * 0.5)
    if abs(boss_hp - boss["hp"]) > boss["hp"] * 0.01:
        fails.append("boss hp 表内%s 复算%s" % (boss["hp"], boss_hp))

    s = cfg["scoring"]
    ex = s["worked_example"]
    states = s["score_by_state"]
    total = (ex["dual"] * states["dual"] + ex["single_tagged"] * states["single_tagged"]
             + ex["rumor"] * states["rumor"] + ex["blank"] * states["blank"])
    zheng = max(0, total / s["denominator"] * 100 - s["rumor_penalty"] * ex["rumor_cards"])

    t = cfg["tutorial"]
    dur = t["duration_sec"]
    n_t = lambda x: t["onscreen_cap"] * (x / dur)
    ttk_t = lambda x: t["ttk_from"] + (t["ttk_to"] - t["ttk_from"]) * (x / dur)
    lam_t = lambda x: max(n_t(x), 3.0) / ttk_t(x)
    steps_t = dur * 10
    dt_t = dur / steps_t
    kills_t = sum((lam_t(k * dt_t) + lam_t((k + 1) * dt_t)) / 2 * dt_t for k in range(steps_t))

    l6_sum = sum(w["levels"][-1]["share"] for w in cfg["weapons"])

    print("file            %s" % path)
    print("waves checked   %d" % len(cfg["waves"]))
    print("kills 8min      %s" % format(round(kills), ","))
    print("xp 8min         %s -> level %d" % (format(round(xp), ","), lvl))
    print("boss hp         %s (table %s)" % (format(boss_hp, ","), format(boss["hp"], ",")))
    print("zheng example   %.2f" % zheng)
    print("tutorial kills  %s (3min, cap %d)" % (format(round(kills_t), ","), t["onscreen_cap"]))
    print("weapon L6 sum   %.2f" % l6_sum)
    print("cards / events  %d / %d" % (len(cfg["rumor_cards"]), len(cfg["dual_source_events"])))

    if fails:
        print("\nFAIL")
        for f in fails:
            print(" -", f)
        return 1
    print("\nOK: table and curves agree")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "Config/game_config.v0.1.json"))
