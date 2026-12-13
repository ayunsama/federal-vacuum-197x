#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
《联邦真空 197X》主席团表决 · 激辩唱票（council）高精度离线 DSP 原创配乐渲染器 v2
100% 原创旋律、和声与程序合成（零版权风险）：
- 保留前段强劲拳击感底鼓、16 分滚动 Trance Bass 与立体声晶体琶音
- 彻底优化中段与终极副歌：纯正 A 自然小调和声（零跑调/零刺耳半音冲突）、黄金中高频音区（G4–A5）、丝滑圆润双层 Synth Lead（彻底消除“刺耳电子小提琴”感）
- 中段改为干脆利落的 Breakbeat 切分 Pluck Stab + 32 分军鼓滚奏与白噪 Riser（去除怪异尖啸共振峰）
- 末尾增加 2 小节完整主和弦落槌收束与自然混响淡出（绝不戛然而止）
"""

import math
import os
import subprocess
import wave
import numpy as np

SR = 44100
BPM = 142.0
BEAT_SEC = 60.0 / BPM
STEP_SEC = BEAT_SEC / 4.0  # 16 分音符
BAR_STEPS = 16
MAIN_BARS = 32
OUTRO_BARS = 2  # 末尾 2 小节完整落槌收束与自然混响淡出（绝不戛然而止）
TOTAL_BARS = MAIN_BARS + OUTRO_BARS
TOTAL_STEPS = TOTAL_BARS * BAR_STEPS
TOTAL_SEC = TOTAL_STEPS * STEP_SEC
TOTAL_SAMPLES = int(round(TOTAL_SEC * SR))

RNG = np.random.default_rng(19740318)


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def polyblep(t: np.ndarray, dt: np.ndarray) -> np.ndarray:
    """PolyBLEP 抗混叠修正，彻底消除数字毛刺"""
    out = np.zeros_like(t)
    m1 = t < dt
    if np.any(m1):
        x = t[m1] / dt[m1]
        out[m1] = x + x - x * x - 1.0
    m2 = t > (1.0 - dt)
    if np.any(m2):
        x = (t[m2] - 1.0) / dt[m2]
        out[m2] = x * x + x + x + 1.0
    return out


def blep_saw(phase: np.ndarray, dt: np.ndarray) -> np.ndarray:
    return (2.0 * phase - 1.0) - polyblep(phase, dt)


def blep_pulse(phase: np.ndarray, dt: np.ndarray, pw: float = 0.5) -> np.ndarray:
    val = np.where(phase < pw, 1.0, -1.0)
    val += polyblep(phase, dt)
    p2 = (phase + (1.0 - pw)) % 1.0
    val -= polyblep(p2, dt)
    return val


def biquad_process_mono(x: np.ndarray, ftype: str, fc: float, q: float = 0.707, gain_db: float = 0.0) -> np.ndarray:
    """频域精确二阶 Biquad 滤波"""
    fc = float(np.clip(fc, 22.0, SR * 0.45))
    w0 = 2.0 * math.pi * fc / SR
    cw = math.cos(w0)
    sw = math.sin(w0)
    alpha = sw / (2.0 * max(0.15, q))
    A = 10.0 ** (gain_db / 40.0)

    if ftype == 'lp':
        b0 = (1.0 - cw) * 0.5; b1 = 1.0 - cw; b2 = b0
        a0 = 1.0 + alpha; a1 = -2.0 * cw; a2 = 1.0 - alpha
    elif ftype == 'hp':
        b0 = (1.0 + cw) * 0.5; b1 = -(1.0 + cw); b2 = b0
        a0 = 1.0 + alpha; a1 = -2.0 * cw; a2 = 1.0 - alpha
    elif ftype == 'bp':
        b0 = alpha; b1 = 0.0; b2 = -alpha
        a0 = 1.0 + alpha; a1 = -2.0 * cw; a2 = 1.0 - alpha
    elif ftype == 'peak':
        b0 = 1.0 + alpha * A; b1 = -2.0 * cw; b2 = 1.0 - alpha * A
        a0 = 1.0 + alpha / A; a1 = -2.0 * cw; a2 = 1.0 - alpha / A
    elif ftype == 'ls':
        sq = 2.0 * math.sqrt(A) * alpha
        b0 = A * ((A + 1.0) - (A - 1.0) * cw + sq)
        b1 = 2.0 * A * ((A - 1.0) - (A + 1.0) * cw)
        b2 = A * ((A + 1.0) - (A - 1.0) * cw - sq)
        a0 = (A + 1.0) + (A - 1.0) * cw + sq
        a1 = -2.0 * ((A - 1.0) + (A + 1.0) * cw)
        a2 = (A + 1.0) + (A - 1.0) * cw - sq
    elif ftype == 'hs':
        sq = 2.0 * math.sqrt(A) * alpha
        b0 = A * ((A + 1.0) + (A - 1.0) * cw + sq)
        b1 = -2.0 * A * ((A - 1.0) + (A + 1.0) * cw)
        b2 = A * ((A + 1.0) + (A - 1.0) * cw - sq)
        a0 = (A + 1.0) - (A - 1.0) * cw + sq
        a1 = 2.0 * ((A - 1.0) - (A + 1.0) * cw)
        a2 = (A + 1.0) - (A - 1.0) * cw - sq
    else:
        return x.copy()

    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0
    n = len(x)
    ir_len = min(n, max(512, int(SR * min(0.35, 0.03 * max(1.0, q)))))
    nfft = 1 << (n + ir_len - 1).bit_length()
    if nfft > 2 * n and n > 65536:
        nfft = 1 << n.bit_length()
    freqs = np.fft.rfftfreq(nfft, d=1.0 / SR)
    z1 = np.exp(-1j * 2.0 * math.pi * freqs / SR)
    H = (b0 + b1 * z1 + b2 * (z1 * z1)) / (1.0 + a1 * z1 + a2 * (z1 * z1))
    y = np.fft.irfft(np.fft.rfft(x, n=nfft) * H, n=nfft)[:n]
    return y.astype(np.float32)


def biquad_stereo(st: np.ndarray, ftype: str, fc: float, q: float = 0.707, gain_db: float = 0.0) -> np.ndarray:
    fc = float(np.clip(fc, 22.0, SR * 0.45))
    w0 = 2.0 * math.pi * fc / SR
    cw = math.cos(w0)
    sw = math.sin(w0)
    alpha = sw / (2.0 * max(0.15, q))
    A = 10.0 ** (gain_db / 40.0)

    if ftype == 'lp':
        b0 = (1.0 - cw) * 0.5; b1 = 1.0 - cw; b2 = b0
        a0 = 1.0 + alpha; a1 = -2.0 * cw; a2 = 1.0 - alpha
    elif ftype == 'hp':
        b0 = (1.0 + cw) * 0.5; b1 = -(1.0 + cw); b2 = b0
        a0 = 1.0 + alpha; a1 = -2.0 * cw; a2 = 1.0 - alpha
    elif ftype == 'bp':
        b0 = alpha; b1 = 0.0; b2 = -alpha
        a0 = 1.0 + alpha; a1 = -2.0 * cw; a2 = 1.0 - alpha
    elif ftype == 'peak':
        b0 = 1.0 + alpha * A; b1 = -2.0 * cw; b2 = 1.0 - alpha * A
        a0 = 1.0 + alpha / A; a1 = -2.0 * cw; a2 = 1.0 - alpha / A
    elif ftype == 'ls':
        sq = 2.0 * math.sqrt(A) * alpha
        b0 = A * ((A + 1.0) - (A - 1.0) * cw + sq)
        b1 = 2.0 * A * ((A - 1.0) - (A + 1.0) * cw)
        b2 = A * ((A + 1.0) - (A - 1.0) * cw - sq)
        a0 = (A + 1.0) + (A - 1.0) * cw + sq
        a1 = -2.0 * ((A - 1.0) + (A + 1.0) * cw)
        a2 = (A + 1.0) + (A - 1.0) * cw - sq
    elif ftype == 'hs':
        sq = 2.0 * math.sqrt(A) * alpha
        b0 = A * ((A + 1.0) + (A - 1.0) * cw + sq)
        b1 = -2.0 * A * ((A - 1.0) + (A + 1.0) * cw)
        b2 = A * ((A + 1.0) + (A - 1.0) * cw - sq)
        a0 = (A + 1.0) - (A - 1.0) * cw + sq
        a1 = 2.0 * ((A - 1.0) - (A + 1.0) * cw)
        a2 = (A + 1.0) - (A - 1.0) * cw - sq
    else:
        return st.copy()

    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0
    n = st.shape[0]
    nfft = 1 << (n + 2048).bit_length()
    freqs = np.fft.rfftfreq(nfft, d=1.0 / SR)
    z1 = np.exp(-1j * 2.0 * math.pi * freqs / SR)
    H = (b0 + b1 * z1 + b2 * (z1 * z1)) / (1.0 + a1 * z1 + a2 * (z1 * z1))
    out = np.empty_like(st, dtype=np.float32)
    for ch in range(2):
        out[:, ch] = np.fft.irfft(np.fft.rfft(st[:, ch], n=nfft) * H, n=nfft)[:n]
    return out


def dynamic_lp_note(st: np.ndarray, fc_start: float, fc_end: float, decay_sec: float, q: float = 0.95) -> np.ndarray:
    """顺滑三段加权模拟低通滤波包络（温和 Q 值，零尖刺啸叫）"""
    n = st.shape[0]
    t = np.arange(n, dtype=np.float32) / SR
    w_bright = np.exp(-t / max(0.015, decay_sec))[:, None]
    w_mid = np.clip(np.exp(-t / max(0.03, decay_sec * 2.5)) - w_bright[:, 0] * 0.45, 0.0, 1.0)[:, None]
    w_dark = np.clip(1.0 - w_bright[:, 0] - w_mid[:, 0] * 0.5, 0.0, 1.0)[:, None]
    fc_mid = math.sqrt(fc_start * fc_end)
    y_bright = biquad_stereo(st, 'lp', fc_start, q=q)
    y_mid = biquad_stereo(st, 'lp', fc_mid, q=max(0.72, q * 0.85))
    y_dark = biquad_stereo(st, 'lp', fc_end, q=0.707)
    return (y_bright * w_bright + y_mid * w_mid + y_dark * w_dark).astype(np.float32)


def add_stereo(buf: np.ndarray, start_idx: int, clip: np.ndarray, gain: float = 1.0):
    if start_idx >= buf.shape[0] or clip.shape[0] == 0:
        return
    end_idx = min(buf.shape[0], start_idx + clip.shape[0])
    length = end_idx - start_idx
    if length > 0:
        buf[start_idx:end_idx] += clip[:length] * gain


# ================= 鼓组与过渡音效 =================

def make_punchy_kick(accent: float = 1.0) -> np.ndarray:
    dur = 0.28
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float64) / SR
    freq = 49.0 + 380.0 * np.exp(-t / 0.014) + 75.0 * np.exp(-t / 0.055)
    phase = 2.0 * math.pi * np.cumsum(freq) / SR
    body = np.sin(phase)
    amp = np.minimum(1.0, t / 0.0018) * np.exp(-t / 0.115) * (1.0 - np.clip((t - 0.19) / 0.08, 0.0, 1.0))
    click_noise = RNG.standard_normal(n) * np.exp(-t / 0.0032)
    click_tone = np.sin(2.0 * math.pi * 1900.0 * t) * np.exp(-t / 0.0025)
    click = biquad_process_mono((click_noise * 0.55 + click_tone * 0.45).astype(np.float32), 'bp', 2600.0, q=1.0)

    mono = body * amp * 1.15 + click * 0.34
    mono = np.tanh(mono * (1.52 * accent)) / math.tanh(1.52)
    mono = biquad_process_mono(mono.astype(np.float32), 'hp', 34.0, q=0.7)
    return np.stack([mono, mono], axis=1) * 0.88


def make_snare_clap(tight: bool = False) -> np.ndarray:
    dur = 0.24 if not tight else 0.14
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float64) / SR
    f_body = 148.0 + 92.0 * np.exp(-t / 0.018)
    body = np.sin(2.0 * math.pi * np.cumsum(f_body) / SR) * np.exp(-t / (0.042 if tight else 0.068)) * 0.65

    clap = np.zeros((n, 2), dtype=np.float64)
    offsets = [0.0, 0.0085, 0.0165, 0.023] if not tight else [0.0, 0.006]
    for idx, off in enumerate(offsets):
        s_idx = int(off * SR)
        if s_idx >= n:
            continue
        dt = t[:n - s_idx]
        env = np.exp(-dt / (0.011 if idx < len(offsets) - 1 else (0.055 if not tight else 0.032)))
        w = 0.52 if idx < len(offsets) - 1 else 0.92
        clap[s_idx:, 0] += RNG.standard_normal(n - s_idx) * env * w
        clap[s_idx:, 1] += RNG.standard_normal(n - s_idx) * env * w

    clap_f = biquad_stereo(clap.astype(np.float32), 'bp', 1700.0, q=0.95)
    wire = biquad_stereo(
        np.stack([
            RNG.standard_normal(n) * np.exp(-t / (0.072 if not tight else 0.038)),
            RNG.standard_normal(n) * np.exp(-t / (0.072 if not tight else 0.038))
        ], axis=1).astype(np.float32),
        'hp', 4800.0, q=0.8
    )
    out = np.stack([body, body], axis=1) + clap_f * 0.70 + wire * 0.38
    return (np.tanh(out * 1.32) * 0.68).astype(np.float32)


def make_hihat(is_open: bool = False, pan: float = 0.0) -> np.ndarray:
    dur = 0.20 if is_open else 0.050
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float64) / SR
    ratios = [317.0, 469.0, 583.0, 791.0, 1087.0, 1423.0]
    metal = np.zeros(n, dtype=np.float64)
    for f in ratios:
        metal += np.sign(np.sin(2.0 * math.pi * f * 4.2 * t + RNG.uniform(0, 6.28)))
    metal /= len(ratios)
    raw = metal * 0.44 + RNG.standard_normal(n) * 0.56
    env = np.minimum(1.0, t / 0.0012) * np.exp(-t / (0.075 if is_open else 0.014))
    sig = biquad_process_mono((raw * env).astype(np.float32), 'hp', 7400.0 if is_open else 8800.0, q=0.82)
    sig = biquad_process_mono(sig, 'peak', 11200.0, q=1.2, gain_db=2.5)
    g_l = math.cos((pan + 1.0) * math.pi * 0.25)
    g_r = math.sin((pan + 1.0) * math.pi * 0.25)
    return np.stack([sig * g_l, sig * g_r], axis=1).astype(np.float32)


def make_crash_impact(long_tail: bool = False) -> np.ndarray:
    dur = 3.2 if long_tail else 2.4
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float64) / SR
    crash = np.zeros((n, 2), dtype=np.float64)
    for ch in range(2):
        metal = np.zeros(n, dtype=np.float64)
        for f in [295.0, 443.0, 619.0, 887.0, 1213.0, 1699.0]:
            metal += np.sign(np.sin(2.0 * math.pi * (f * (3.6 + ch * 0.07)) * t + RNG.uniform(0, 6.28)))
        raw = metal * 0.10 + RNG.standard_normal(n) * 0.90
        env = np.minimum(1.0, t / 0.006) * np.exp(-t / (1.15 if long_tail else 0.80))
        crash[:, ch] = raw * env
    crash_f = biquad_stereo(crash.astype(np.float32), 'hp', 4400.0, q=0.7)
    crash_f = biquad_stereo(crash_f, 'lp', 12500.0, q=0.7)

    f_sub = 38.0 + 110.0 * np.exp(-t / 0.14)
    sub = np.sin(2.0 * math.pi * np.cumsum(f_sub) / SR) * np.minimum(1.0, t / 0.004) * np.exp(-t / 0.52) * 0.68
    sub = np.tanh(sub * 1.35).astype(np.float32)
    return (crash_f * 0.36 + np.stack([sub, sub], axis=1) * 0.64).astype(np.float32)


def make_riser(dur_sec: float, freq_start: float = 340.0, freq_end: float = 6800.0) -> np.ndarray:
    """丝滑白噪扫频 Riser（收敛尖锐高频，保留澎湃上升推力）"""
    n = int(SR * dur_sec)
    t = np.arange(n, dtype=np.float64) / SR
    u = t / dur_sec
    env = (u ** 1.8) * np.minimum(1.0, (1.0 - u) / 0.018)

    raw = RNG.standard_normal((n, 2)).astype(np.float32)
    out = np.zeros((n, 2), dtype=np.float32)
    bands = 7
    for b in range(bands):
        center_u = b / (bands - 1)
        fc = freq_start * ((freq_end / freq_start) ** center_u)
        w = np.exp(-0.5 * ((u - center_u) / 0.22) ** 2)[:, None].astype(np.float32)
        out += biquad_stereo(raw, 'bp', fc, q=2.0) * w

    # 柔和低八度音高爬升铺底（A3 -> A4，绝不刺耳）
    f_pitch = 220.0 * (2.0 ** (1.0 * (u ** 1.5)))
    dt = f_pitch / SR
    ph = np.cumsum(dt) % 1.0
    saw1 = blep_saw(ph, dt)
    saw2 = blep_saw((np.cumsum(dt * 1.004) + 0.37) % 1.0, dt * 1.004)
    pitch_st = biquad_stereo(np.stack([saw1, saw2], axis=1).astype(np.float32), 'lp', 2400.0, q=0.8)
    return (out * 0.36 + pitch_st * 0.14) * env[:, None].astype(np.float32)


# ================= 丝滑悦耳的旋律与和声乐器 =================

def make_warm_supersaw(
    midi: float,
    dur_sec: float,
    n_voices: int = 5,
    detune_semitones: float = 0.085,
    attack: float = 0.012,
    release: float = 0.12,
    fc_start: float = 3800.0,
    fc_end: float = 1350.0,
    f_decay: float = 0.24,
    q: float = 0.85,
    sub_level: float = 0.18,
    stereo_width: float = 0.80
) -> np.ndarray:
    """凝聚、音准纯正、温暖不刺耳的宽立体声 Supersaw Pad / Chord"""
    total_dur = dur_sec + release
    n = int(SR * total_dur)
    t = np.arange(n, dtype=np.float64) / SR
    base_hz = midi_to_hz(midi)

    detunes = [0.0] if n_voices == 1 else np.linspace(-detune_semitones, detune_semitones, n_voices)
    pans = [0.0] if n_voices == 1 else np.linspace(-stereo_width, stereo_width, n_voices)

    st = np.zeros((n, 2), dtype=np.float64)
    for det, pan in zip(detunes, pans):
        ratio = 2.0 ** (det / 12.0)
        dt = np.full(n, (base_hz * ratio) / SR, dtype=np.float64)
        ph = (RNG.uniform(0.0, 1.0) + np.cumsum(dt)) % 1.0
        w = blep_saw(ph, dt)
        cw = 1.25 if abs(det) < 1e-4 else 0.88
        st[:, 0] += w * math.cos((pan + 1.0) * math.pi * 0.25) * cw
        st[:, 1] += w * math.sin((pan + 1.0) * math.pi * 0.25) * cw

    st /= math.sqrt(n_voices)
    if sub_level > 0.0:
        sub_sig = np.sin(2.0 * math.pi * (base_hz * 0.5) * t) * sub_level
        st[:, 0] += sub_sig
        st[:, 1] += sub_sig

    att = np.minimum(1.0, t / max(0.003, attack))
    rel = np.where(t > dur_sec, np.exp(-(t - dur_sec) / max(0.02, release * 0.45)), 1.0)
    tail_fade = np.clip((total_dur - t) / 0.008, 0.0, 1.0)
    st = (st * (att * rel * tail_fade)[:, None]).astype(np.float32)
    return dynamic_lp_note(st, fc_start=fc_start, fc_end=fc_end, decay_sec=f_decay, q=q)


def make_smooth_lead_note(
    midi: float,
    dur_sec: float,
    brightness: float = 4400.0,
    add_sub: bool = True
) -> np.ndarray:
    """
    全新丝滑高级电音主音（彻底告别“刺耳小提琴”感！）：
    - 凝聚 5 声部极微失谐（±0.06 半音，音准稳如磐石！）
    - 融合温暖三角波核心 + 柔和锯齿泛音 + 极短清脆电钢 Pluck 敲击头
    - 丝滑低通包络（绝不在 3–6kHz 啸叫），宽声场靠后续立体声乒乓延迟与大厅混响撑开
    """
    release = 0.11
    total_dur = dur_sec + release
    n = int(SR * total_dur)
    t = np.arange(n, dtype=np.float64) / SR
    hz = midi_to_hz(midi)

    # 1. 凝聚立体声柔锯齿 + 脉宽层（音准极稳）
    detunes = [-0.065, -0.03, 0.0, 0.03, 0.065]
    pans = [-0.55, -0.28, 0.0, 0.28, 0.55]
    st = np.zeros((n, 2), dtype=np.float64)
    for det, pan in zip(detunes, pans):
        f = hz * (2.0 ** (det / 12.0))
        dt = np.full(n, f / SR, dtype=np.float64)
        ph = (RNG.uniform(0.0, 1.0) + np.cumsum(dt)) % 1.0
        # 55% 柔锯齿 + 45% 温暖脉宽（比纯锯齿顺耳饱满十倍！）
        w = blep_saw(ph, dt) * 0.55 + blep_pulse(ph, dt, pw=0.42) * 0.45
        cw = 1.30 if det == 0.0 else 0.85
        st[:, 0] += w * math.cos((pan + 1.0) * math.pi * 0.25) * cw
        st[:, 1] += w * math.sin((pan + 1.0) * math.pi * 0.25) * cw
    st /= math.sqrt(len(detunes))

    # 2. 温暖基频正弦核心 + 清脆短促 Pluck 敲击瞬态（让每个音头颗颗分明、利落不粘连）
    core = np.sin(2.0 * math.pi * hz * t) * 0.34
    pluck = np.sin(2.0 * math.pi * (hz * 2.0) * t) * (0.22 * np.exp(-t / 0.025))
    st[:, 0] += core + pluck
    st[:, 1] += core + pluck

    if add_sub:
        sub = np.sin(2.0 * math.pi * (hz * 0.5) * t) * 0.22
        st[:, 0] += sub
        st[:, 1] += sub

    # 平滑包络（6ms 起音 + 轻微自然衰减，不僵硬）
    att = np.minimum(1.0, t / 0.006)
    sust = 0.78 + 0.22 * np.exp(-t / 0.16)
    rel = np.where(t > dur_sec, np.exp(-(t - dur_sec) / 0.045), 1.0)
    tail_fade = np.clip((total_dur - t) / 0.008, 0.0, 1.0)
    st = (st * (att * sust * rel * tail_fade)[:, None]).astype(np.float32)

    return dynamic_lp_note(st, fc_start=brightness, fc_end=1450.0, decay_sec=0.14, q=0.88)


def make_rolling_bass_note(midi: float, dur_sec: float, accent: float = 1.0) -> np.ndarray:
    n = int(SR * (dur_sec + 0.025))
    t = np.arange(n, dtype=np.float64) / SR
    hz = midi_to_hz(midi)
    dt = np.full(n, hz / SR, dtype=np.float64)
    ph = np.cumsum(dt) % 1.0

    saw = blep_saw(ph, dt) * 0.65 + blep_pulse((ph + 0.25) % 1.0, dt, pw=0.38) * 0.35
    sub = np.sin(2.0 * math.pi * ph) * 0.75

    env = np.minimum(1.0, t / 0.0025) * np.exp(-t / (dur_sec * 0.85))
    env *= np.clip((dur_sec + 0.025 - t) / 0.008, 0.0, 1.0)

    saw_st = np.stack([saw * env, saw * env], axis=1).astype(np.float32)
    saw_f = dynamic_lp_note(saw_st, fc_start=1750.0 + 1250.0 * accent, fc_end=230.0 + 130.0 * accent, decay_sec=0.056, q=1.9)
    sub_m = (sub * env).astype(np.float32)
    out = saw_f * 0.60 + np.stack([sub_m, sub_m], axis=1) * 0.60
    return (np.tanh(out * 1.32) * 0.78).astype(np.float32)


def make_pluck_arp_note(midi: float, dur_sec: float, pan: float = 0.0, bright: float = 5400.0) -> np.ndarray:
    """晶莹柔和的电子拨弦 Pluck（音色清脆透明、绝不刺耳）"""
    n = int(SR * (dur_sec + 0.16))
    t = np.arange(n, dtype=np.float64) / SR
    hz = midi_to_hz(midi)
    sig = np.zeros(n, dtype=np.float64)
    for det in (-0.05, 0.0, 0.05):
        dt = np.full(n, hz * (2.0 ** (det / 12.0)) / SR, dtype=np.float64)
        ph = (RNG.uniform(0, 1) + np.cumsum(dt)) % 1.0
        sig += blep_saw(ph, dt)
    sig /= 3.0
    fm_mod = np.sin(2.0 * math.pi * hz * 2.0 * t) * (1.2 * np.exp(-t / 0.020))
    fm_bell = np.sin(2.0 * math.pi * hz * t + fm_mod) * np.exp(-t / 0.085)

    env = np.minimum(1.0, t / 0.002) * np.exp(-t / 0.11)
    raw = (sig * 0.65 + fm_bell * 0.50) * env
    g_l = math.cos((pan + 1.0) * math.pi * 0.25)
    g_r = math.sin((pan + 1.0) * math.pi * 0.25)
    st = np.stack([raw * g_l, raw * g_r], axis=1).astype(np.float32)
    return dynamic_lp_note(st, fc_start=bright, fc_end=980.0, decay_sec=0.062, q=1.05)


def make_break_stab(chord_notes: list[int], dur_sec: float, pan: float = 0.0) -> np.ndarray:
    """中段 Breakbeat 干脆利落电音和弦短打（取代发怪声的元音共振峰！）"""
    n = int(SR * (dur_sec + 0.08))
    t = np.arange(n, dtype=np.float64) / SR
    acc = np.zeros((n, 2), dtype=np.float32)
    for m in chord_notes:
        hz = midi_to_hz(m)
        dt = np.full(n, hz / SR, dtype=np.float64)
        ph1 = (RNG.uniform(0, 1) + np.cumsum(dt)) % 1.0
        ph2 = (RNG.uniform(0, 1) + np.cumsum(dt * 1.004)) % 1.0
        w_l = blep_saw(ph1, dt) * 0.6 + np.sin(2.0 * math.pi * ph1) * 0.4
        w_r = blep_saw(ph2, dt * 1.004) * 0.6 + np.sin(2.0 * math.pi * ph2) * 0.4
        acc[:, 0] += w_l.astype(np.float32)
        acc[:, 1] += w_r.astype(np.float32)
    acc /= max(1.0, math.sqrt(len(chord_notes)))

    env = np.minimum(1.0, t / 0.003) * np.exp(-t / max(0.055, dur_sec * 0.72))
    env *= np.clip((dur_sec + 0.08 - t) / 0.008, 0.0, 1.0)
    g_l = math.cos((pan + 1.0) * math.pi * 0.25)
    g_r = math.sin((pan + 1.0) * math.pi * 0.25)
    st = np.stack([acc[:, 0] * env * g_l, acc[:, 1] * env * g_r], axis=1).astype(np.float32)
    return dynamic_lp_note(st, fc_start=4200.0, fc_end=820.0, decay_sec=0.075, q=1.1)


# ================= 空间效果与母带处理 =================

def apply_pingpong_delay(st: np.ndarray, delay_sec: float, feedback: float = 0.34, wet: float = 0.26) -> np.ndarray:
    d = int(round(delay_sec * SR))
    n = st.shape[0]
    src = biquad_stereo(st, 'hp', 460.0, q=0.7)
    src = biquad_stereo(src, 'lp', 5000.0, q=0.7)

    wet_buf = np.zeros((n, 2), dtype=np.float32)
    cur_l = src[:, 0] * 0.75 + src[:, 1] * 0.25
    cur_r = src[:, 1] * 0.75 + src[:, 0] * 0.25
    gain = 1.0
    for tap in range(1, 7):
        shift = d * tap
        if shift >= n:
            break
        gain *= feedback
        if tap % 2 == 1:
            wet_buf[shift:, 0] += cur_r[:n - shift] * gain
            wet_buf[shift:, 1] += cur_l[:n - shift] * gain * 0.35
        else:
            wet_buf[shift:, 1] += cur_l[:n - shift] * gain
            wet_buf[shift:, 0] += cur_r[:n - shift] * gain * 0.35
    return st + wet_buf * wet


def apply_hall_reverb(st: np.ndarray, decay_sec: float = 1.5, wet: float = 0.22) -> np.ndarray:
    ir_len = int(SR * min(2.4, decay_sec * 1.45))
    t = np.arange(ir_len, dtype=np.float64) / SR
    ir = np.zeros((ir_len, 2), dtype=np.float32)
    for ch in range(2):
        noise = RNG.standard_normal(ir_len)
        env = np.where(t < 0.022, 0.0, np.exp(-(t - 0.022) / (decay_sec * 0.36)))
        for ms, amp in [(12, 0.35), (19, 0.28), (27, 0.22), (38, 0.18)]:
            idx = int((ms + ch * 3.5) * 0.001 * SR)
            if idx < ir_len:
                noise[idx] += amp * (1 if ch == 0 else -1)
        tail = (noise * env).astype(np.float32)
        tail = biquad_process_mono(tail, 'hp', 220.0, q=0.7)
        tail = biquad_process_mono(tail, 'lp', 5600.0, q=0.7)
        ir[:, ch] = tail

    rms = float(np.sqrt(np.mean(ir ** 2)) + 1e-8)
    ir /= (rms * 14.5)

    n = st.shape[0]
    nfft = 1 << (n + ir_len - 1).bit_length()
    wet_sig = np.empty_like(st, dtype=np.float32)
    for ch in range(2):
        wet_sig[:, ch] = np.fft.irfft(
            np.fft.rfft(st[:, ch], n=nfft) * np.fft.rfft(ir[:, ch], n=nfft), n=nfft
        )[:n]
    return st + wet_sig * wet


def build_sidechain_curve(kick_steps: list[int], depth: float = 0.84, release_sec: float = 0.095) -> np.ndarray:
    curve = np.ones(TOTAL_SAMPLES, dtype=np.float32)
    rel_n = int(SR * (release_sec * 4.2))
    t = np.arange(rel_n, dtype=np.float64) / SR
    duck_shape = (1.0 - depth * np.minimum(1.0, t / 0.002) * np.exp(-t / release_sec)).astype(np.float32)
    for stp in kick_steps:
        idx = int(round(stp * STEP_SEC * SR))
        if idx >= TOTAL_SAMPLES:
            continue
        end = min(TOTAL_SAMPLES, idx + rel_n)
        curve[idx:end] = np.minimum(curve[idx:end], duck_shape[:end - idx])
    return curve[:, None]


def master_chain(st: np.ndarray) -> np.ndarray:
    """温暖通透母带链：扎实低频 + 温柔削峰 2.6–4.5kHz（零刺耳）+ 自然结尾渐弱"""
    x = biquad_stereo(st, 'hp', 30.0, q=0.707)
    x = biquad_stereo(x, 'ls', 86.0, q=0.75, gain_db=2.2)
    x = biquad_stereo(x, 'peak', 310.0, q=1.1, gain_db=-1.6)
    # 柔化人耳最容易觉得“刺耳发尖”的 3.2kHz 频段，让整体顺耳耐听
    x = biquad_stereo(x, 'peak', 3200.0, q=1.0, gain_db=-2.2)
    x = biquad_stereo(x, 'hs', 11000.0, q=0.75, gain_db=1.2)

    mid = (x[:, 0] + x[:, 1]) * 0.5
    side = (x[:, 0] - x[:, 1]) * 0.5
    side_hi = biquad_process_mono(side, 'hp', 145.0, q=0.75) * 1.15
    x = np.stack([mid + side_hi, mid - side_hi], axis=1)

    # 仅以主体 32 小节 RMS 做响度归一化（避免 2 小节尾奏拉高整体增益）
    main_end = int(round(MAIN_BARS * BAR_STEPS * STEP_SEC * SR))
    rms = float(np.sqrt(np.mean(x[:main_end] ** 2)) + 1e-8)
    x = x * (0.255 / rms)
    x = np.tanh(x * 1.12) / math.tanh(1.12)
    peak = float(np.max(np.abs(x)) + 1e-8)
    x = x * (0.93 / peak)

    # 开头 12ms 极短淡入 + 末尾最后 1.6 秒顺滑指数淡出到完全安静（绝对零戛然而止！）
    fade_in_n = int(0.012 * SR)
    x[:fade_in_n] *= np.linspace(0.0, 1.0, fade_in_n, dtype=np.float32)[:, None]

    fade_out_n = int(1.85 * SR)
    u = np.linspace(0.0, 1.0, fade_out_n, dtype=np.float32)
    fade_out = ((1.0 - u) ** 1.6)[:, None]
    x[-fade_out_n:] *= fade_out
    return x.astype(np.float32)


# ================= 100% 纯正 A 自然小调《主席团激辩唱票 v2》编曲 =================

def compose_and_render() -> np.ndarray:
    drums_bus = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    bass_bus = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    pad_bus = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    lead_bus = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    arp_bus = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    fx_bus = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)

    kick_main = make_punchy_kick(1.05)
    kick_soft = make_punchy_kick(0.78)
    snare_full = make_snare_clap(tight=False)
    snare_tight = make_snare_clap(tight=True)
    hat_closed_l = make_hihat(False, pan=-0.28)
    hat_closed_r = make_hihat(False, pan=0.28)
    hat_open_l = make_hihat(True, pan=-0.38)
    hat_open_r = make_hihat(True, pan=0.38)
    crash_imp = make_crash_impact(long_tail=False)
    crash_outro = make_crash_impact(long_tail=True)

    # 严格纯正 A 自然小调电音史诗进行（Am=45, F=41, C=48, G=43, Dm=50, Em=40）——零怪异半音撞击！
    bar_roots = [
        45, 41, 48, 43, 45, 41, 48, 43,  # Section A (0..7): Am F C G × 2（前段顺滑带劲）
        45, 41, 48, 43, 50, 45, 41, 43,  # Section B (8..15): 副歌 1（大气燃爆、和声极度流畅）
        45, 45, 41, 43, 45, 41, 50, 43,  # Section C (16..23): Breakbeat 切分 + 加速滚鼓 Build-up
        45, 41, 48, 43, 50, 41, 43, 40,  # Section D (24..31): 终极唱票副歌（末尾 Em/G 顺滑收束回 Am！）
    ]
    chord_map = {
        45: [57, 60, 64, 69],  # Am (A C E A)
        41: [53, 57, 60, 65],  # F  (F A C F)
        48: [55, 60, 64, 67],  # C  (G C E G)
        43: [55, 59, 62, 67],  # G  (G B D G)
        50: [57, 62, 65, 69],  # Dm (A D F A)
        40: [52, 55, 59, 64],  # Em (E G B E) —— 自然小调属小和弦，零违和感！
    }

    kick_steps = []

    # -------- 1. 鼓组编排 --------
    for bar in range(MAIN_BARS):
        base_step = bar * BAR_STEPS
        sec = bar // 8

        if bar in (8, 24):
            add_stereo(fx_bus, int(round(base_step * STEP_SEC * SR)), crash_imp, gain=0.90)
        elif bar in (4, 16):
            add_stereo(fx_bus, int(round(base_step * STEP_SEC * SR)), crash_imp, gain=0.50)

        for pos in range(BAR_STEPS):
            stp = base_step + pos
            idx = int(round(stp * STEP_SEC * SR))

            if sec in (0, 1, 3):
                is_kick = (pos % 4 == 0)
                if is_kick and not (bar == 7 and pos >= 12) and not (bar == 31 and pos >= 14):
                    add_stereo(drums_bus, idx, kick_main, gain=0.92 if sec > 0 else 0.84)
                    kick_steps.append(stp)
                elif sec in (1, 3) and bar % 2 == 1 and pos == 14 and bar != 31:
                    add_stereo(drums_bus, idx, kick_soft, gain=0.72)
                    kick_steps.append(stp)

                if pos in (4, 12) and not (bar < 2 and pos == 4):
                    add_stereo(drums_bus, idx, snare_full, gain=0.86 if sec > 0 else 0.72)

                if bar in (7, 15, 31) and pos >= 12:
                    if pos in (13, 14, 15):
                        add_stereo(drums_bus, idx, snare_tight, gain=0.64 + (pos - 12) * 0.10)
                        if pos == 15:
                            add_stereo(drums_bus, idx + int(0.5 * STEP_SEC * SR), snare_tight, gain=0.82)
                elif sec in (1, 3) and bar % 4 == 3 and pos in (14, 15):
                    add_stereo(drums_bus, idx, snare_tight, gain=0.66)

                if pos % 4 == 2:
                    add_stereo(drums_bus, idx, hat_open_r if (pos // 4) % 2 == 0 else hat_open_l, gain=0.44 if sec > 0 else 0.34)
                elif pos % 2 == 1:
                    add_stereo(drums_bus, idx, hat_closed_l if pos % 4 == 1 else hat_closed_r, gain=0.24 if sec > 0 else 0.18)

            else:
                # Section C: 刺激 Breakbeat 切分 + 加速滚鼓 Build-up
                if bar < 20:
                    if pos in (0, 3, 6, 10) or (bar % 2 == 1 and pos == 14):
                        add_stereo(drums_bus, idx, kick_main if pos in (0, 10) else kick_soft, gain=0.90)
                        kick_steps.append(stp)
                    if pos in (4, 12) or (bar % 2 == 1 and pos == 15):
                        add_stereo(drums_bus, idx, snare_full if pos in (4, 12) else snare_tight, gain=0.84)
                    if pos % 2 == 0:
                        add_stereo(drums_bus, idx, hat_closed_l if pos % 4 == 0 else hat_open_r, gain=0.26 if pos % 4 == 0 else 0.36)
                else:
                    if bar == 20 and pos % 4 == 0:
                        add_stereo(drums_bus, idx, kick_main, gain=0.86)
                        kick_steps.append(stp)
                        add_stereo(drums_bus, idx, snare_tight, gain=0.58)
                    elif bar == 21 and pos % 2 == 0:
                        add_stereo(drums_bus, idx, snare_tight, gain=0.55 + pos * 0.015)
                        if pos % 4 == 0:
                            add_stereo(drums_bus, idx, kick_soft, gain=0.76)
                            kick_steps.append(stp)
                    elif bar == 22:
                        add_stereo(drums_bus, idx, snare_tight, gain=0.52 + pos * 0.025)
                    elif bar == 23:
                        if pos < 12:
                            g = 0.68 + pos * 0.022
                            add_stereo(drums_bus, idx, snare_tight, gain=g)
                            add_stereo(drums_bus, idx + int(0.5 * STEP_SEC * SR), snare_tight, gain=g * 0.86)
                        elif pos == 12:
                            add_stereo(drums_bus, idx, snare_full, gain=0.96)
                            add_stereo(drums_bus, idx, kick_main, gain=0.94)
                            kick_steps.append(stp)

    # Outro 收束落槌：bar 32 第 1 拍一记沉稳定音大鼓 + 长尾 Crash 吊镲，绝不戛然而止！
    outro_idx = int(round(MAIN_BARS * BAR_STEPS * STEP_SEC * SR))
    add_stereo(drums_bus, outro_idx, kick_main, gain=0.92)
    add_stereo(fx_bus, outro_idx, crash_outro, gain=0.82)
    kick_steps.append(MAIN_BARS * BAR_STEPS)

    # Riser 扫频上升
    add_stereo(fx_bus, int(round((6 * BAR_STEPS) * STEP_SEC * SR)), make_riser(2.0 * BAR_STEPS * STEP_SEC, 360, 6200), gain=0.74)
    add_stereo(fx_bus, int(round((20 * BAR_STEPS) * STEP_SEC * SR)), make_riser(3.75 * BAR_STEPS * STEP_SEC, 300, 7200), gain=0.92)

    # -------- 2. 滚动 16 分 Trance Bass --------
    for bar in range(MAIN_BARS):
        sec = bar // 8
        if bar == 23:
            continue
        root_m = bar_roots[bar] - 12
        if root_m < 31:
            root_m += 12
        for pos in range(BAR_STEPS):
            stp = bar * BAR_STEPS + pos
            idx = int(round(stp * STEP_SEC * SR))
            if sec == 2 and bar >= 20:
                if pos % 2 == 0:
                    note_b = make_rolling_bass_note(root_m + (12 if pos % 4 == 2 else 0), STEP_SEC * 1.1, accent=0.72 + (bar - 20) * 0.14)
                    add_stereo(bass_bus, idx, note_b, gain=0.72)
                continue

            if pos % 4 == 0:
                note_b = make_rolling_bass_note(root_m, STEP_SEC * 0.9, accent=0.45)
                add_stereo(bass_bus, idx, note_b, gain=0.58)
            else:
                jump = 12 if (pos in (2, 10, 14)) else (7 if (pos == 15 and bar % 2 == 1) else 0)
                acc = 1.02 if pos % 4 == 2 else 0.76
                if sec == 0 and bar < 4:
                    acc *= 0.65
                note_b = make_rolling_bass_note(root_m + jump, STEP_SEC * 0.92, accent=acc)
                add_stereo(bass_bus, idx, note_b, gain=0.80 if sec != 2 else 0.74)

    # Outro 长音 Sub Bass 落地（Am 根音 A1 沉稳延音自然淡出）
    outro_bass = make_warm_supersaw(33, 2.2, n_voices=1, detune_semitones=0.0, attack=0.01, release=1.1, fc_start=260.0, fc_end=120.0, f_decay=0.8, q=0.72, sub_level=0.0, stereo_width=0.0)
    add_stereo(bass_bus, outro_idx, outro_bass, gain=0.62)

    # -------- 3. 温暖宽立体声和弦铺底 + 中段切分 Stab --------
    for bar in range(MAIN_BARS):
        sec = bar // 8
        if bar == 23:
            continue
        notes = chord_map[bar_roots[bar]]
        base_idx = int(round(bar * BAR_STEPS * STEP_SEC * SR))
        if sec == 0:
            fc_hi = 1700.0 + bar * 210.0
            for m in notes:
                ch_n = make_warm_supersaw(
                    m, BAR_STEPS * STEP_SEC * 0.98, n_voices=5, detune_semitones=0.085,
                    attack=0.08, release=0.22, fc_start=fc_hi, fc_end=920.0, f_decay=0.85, q=0.82, sub_level=0.0
                )
                add_stereo(pad_bus, base_idx, ch_n, gain=0.14)
        elif sec in (1, 3):
            for m in notes:
                ch_n = make_warm_supersaw(
                    m, BAR_STEPS * STEP_SEC * 0.96, n_voices=5, detune_semitones=0.095,
                    attack=0.02, release=0.18,
                    fc_start=3800.0 if sec == 3 else 3300.0,
                    fc_end=1300.0, f_decay=0.45, q=0.85, sub_level=0.0
                )
                add_stereo(pad_bus, base_idx, ch_n, gain=0.145 if sec == 3 else 0.13)
        elif sec == 2 and bar < 22:
            # 干脆、顺耳、极具节奏刺激感的 Breakbeat 和弦短打 Stab（彻底替代发怪声的元音滤波）
            stab_pattern = [
                (0, 1.5, -0.35), (3, 1.0, 0.35), (6, 1.5, -0.25),
                (10, 1.0, 0.35), (12, 1.5, -0.30), (14, 1.0, 0.30)
            ]
            for pos, l_steps, pn in stab_pattern:
                if bar >= 20 and pos % 4 != 0:
                    continue
                idx = int(round((bar * BAR_STEPS + pos) * STEP_SEC * SR))
                st_clip = make_break_stab(notes, l_steps * STEP_SEC, pan=pn)
                add_stereo(lead_bus, idx, st_clip, gain=0.48 if bar < 20 else 0.56)

    # Outro 温暖宽阔的 Am 终结主和弦（2.4 秒延音 + 顺滑淡出，余韵悠长）
    for m in chord_map[45]:
        outro_ch = make_warm_supersaw(
            m, 1.8, n_voices=5, detune_semitones=0.08,
            attack=0.015, release=1.5, fc_start=3400.0, fc_end=850.0, f_decay=0.95, q=0.80, sub_level=0.0
        )
        add_stereo(pad_bus, outro_idx, outro_ch, gain=0.17)

    # -------- 4. 晶莹高频立体声电子拨弦琶音（Pluck Arp）--------
    for bar in range(MAIN_BARS):
        sec = bar // 8
        if bar < 2 or bar in (22, 23):
            continue
        notes = chord_map[bar_roots[bar]]
        arp_seq = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[3] + 12,
                   notes[2] + 12, notes[1] + 12, notes[3] + 12, notes[2] + 12]
        for pos in range(BAR_STEPS):
            if sec in (0, 2) and pos % 2 == 1:
                continue
            stp = bar * BAR_STEPS + pos
            idx = int(round(stp * STEP_SEC * SR))
            m = arp_seq[pos % len(arp_seq)]
            pan = math.sin(pos * 0.85) * 0.72
            n_arp = make_pluck_arp_note(m, STEP_SEC * 0.85, pan=pan, bright=5200.0)
            gain = 0.21 if sec == 3 else (0.18 if sec == 1 else 0.14)
            add_stereo(arp_bus, idx, n_arp, gain=gain)

    # -------- 5. 100% 纯正悦耳、绝不刺耳的黄金音区主旋律（全部严格落在 A 自然小调 G4–A5！）--------
    # Section A (bars 4..7: Am -> F -> C -> G): 冷静锐利的开庭主题动机
    melody_a = [
        # bar 4 (Am: A C E)
        (4, 0, 2.5, 69), (4, 3, 2.5, 72), (4, 6, 2.0, 76), (4, 8, 2.5, 74), (4, 11, 2.0, 72), (4, 14, 2.0, 71),
        # bar 5 (F: F A C)
        (5, 0, 2.5, 72), (5, 3, 2.5, 69), (5, 6, 2.0, 72), (5, 8, 2.5, 76), (5, 11, 2.5, 74), (5, 14, 2.0, 72),
        # bar 6 (C: C E G)
        (6, 0, 2.5, 76), (6, 3, 2.5, 74), (6, 6, 2.0, 72), (6, 8, 2.5, 76), (6, 11, 2.5, 79), (6, 14, 2.0, 76),
        # bar 7 (G: G B D -> 引向副歌 A5!)
        (7, 0, 3.0, 74), (7, 3, 2.5, 76), (7, 6, 2.5, 79), (7, 9, 3.0, 79), (7, 12, 3.5, 76),
    ]

    # Section B (bars 8..15: Am -> F -> C -> G -> Dm -> Am -> F -> G): 激昂流畅副歌 1（最高仅 A5=81，绝对舒适！）
    melody_b = [
        # bar 8 (Am)
        (8, 0, 2.5, 81), (8, 3, 2.5, 79), (8, 6, 2.0, 76), (8, 8, 2.0, 72), (8, 10, 2.0, 74), (8, 12, 3.5, 76),
        # bar 9 (F)
        (9, 0, 2.5, 77), (9, 3, 2.5, 76), (9, 6, 2.0, 72), (9, 8, 2.5, 69), (9, 11, 2.0, 72), (9, 14, 2.0, 74),
        # bar 10 (C)
        (10, 0, 2.5, 76), (10, 3, 2.5, 79), (10, 6, 2.0, 76), (10, 8, 2.5, 74), (10, 11, 2.5, 72), (10, 14, 2.0, 74),
        # bar 11 (G)
        (11, 0, 3.0, 74), (11, 3, 2.5, 71), (11, 6, 2.0, 74), (11, 8, 3.5, 79), (11, 12, 3.5, 76),
        # bar 12 (Dm)
        (12, 0, 2.5, 77), (12, 3, 2.5, 76), (12, 6, 2.0, 74), (12, 8, 2.0, 77), (12, 10, 2.0, 81), (12, 12, 3.5, 77),
        # bar 13 (Am)
        (13, 0, 2.5, 76), (13, 3, 2.5, 74), (13, 6, 2.0, 72), (13, 8, 2.5, 76), (13, 11, 2.0, 74), (13, 14, 2.0, 72),
        # bar 14 (F)
        (14, 0, 2.5, 72), (14, 3, 2.5, 69), (14, 6, 2.0, 72), (14, 8, 2.5, 76), (14, 11, 2.5, 77), (14, 14, 2.0, 76),
        # bar 15 (G)
        (15, 0, 3.0, 74), (15, 3, 2.5, 76), (15, 6, 2.5, 79), (15, 9, 3.0, 76), (15, 12, 3.5, 74),
    ]

    # Section D (bars 24..31: Am -> F -> C -> G -> Dm -> F -> G -> Em -> 收束落主音 A5!):
    # 同样锁定在黄金中高频（MIDI 69..81），通过更紧凑的切分和宽和声推高燃感，彻底杜绝尖刺感！
    melody_d = [
        # bar 24 (Am)
        (24, 0, 2.5, 81), (24, 3, 1.5, 79), (24, 5, 1.5, 76), (24, 7, 1.5, 79), (24, 9, 2.5, 81), (24, 12, 3.5, 76),
        # bar 25 (F)
        (25, 0, 2.5, 77), (25, 3, 2.5, 76), (25, 6, 2.0, 74), (25, 8, 2.5, 72), (25, 11, 2.0, 74), (25, 14, 2.0, 76),
        # bar 26 (C)
        (26, 0, 2.5, 79), (26, 3, 2.5, 76), (26, 6, 2.0, 79), (26, 8, 2.5, 81), (26, 11, 2.5, 79), (26, 14, 2.0, 76),
        # bar 27 (G)
        (27, 0, 3.0, 74), (27, 3, 2.0, 76), (27, 6, 2.0, 79), (27, 8, 3.5, 79), (27, 12, 3.5, 74),
        # bar 28 (Dm)
        (28, 0, 2.5, 77), (28, 3, 2.5, 79), (28, 6, 2.0, 81), (28, 8, 2.0, 79), (28, 10, 2.0, 77), (28, 12, 3.5, 74),
        # bar 29 (F)
        (29, 0, 2.5, 72), (29, 3, 2.5, 74), (29, 6, 2.0, 76), (29, 8, 2.5, 77), (29, 11, 2.0, 76), (29, 14, 2.0, 72),
        # bar 30 (G)
        (30, 0, 2.5, 74), (30, 3, 2.5, 76), (30, 6, 2.0, 79), (30, 8, 2.5, 79), (30, 11, 2.5, 76), (30, 14, 2.0, 74),
        # bar 31 (Em -> 稳健上行收束至 Outro 主音 A5!)
        (31, 0, 2.5, 76), (31, 3, 2.5, 74), (31, 6, 2.0, 76), (31, 8, 2.5, 79), (31, 11, 2.0, 76), (31, 13, 2.5, 79),
    ]

    def render_melody_group(notes_list, gain_main, brightness=4300.0):
        for b_idx, pos, d_steps, m_note in notes_list:
            idx = int(round((b_idx * BAR_STEPS + pos) * STEP_SEC * SR))
            dur = d_steps * STEP_SEC * 0.90
            n_lead = make_smooth_lead_note(m_note, dur, brightness=brightness, add_sub=True)
            add_stereo(lead_bus, idx, n_lead, gain=gain_main)

    render_melody_group(melody_a, gain_main=0.38, brightness=4000.0)
    render_melody_group(melody_b, gain_main=0.42, brightness=4500.0)
    render_melody_group(melody_d, gain_main=0.44, brightness=4700.0)

    # Outro 主音落槌长音（稳稳落在主音 A4=69 + A5=81 的温柔双八度，彻底终结全曲！）
    add_stereo(lead_bus, outro_idx, make_smooth_lead_note(69, 1.55, brightness=3400.0, add_sub=True), gain=0.40)

    # -------- 6. 混音总线处理 --------
    sc_heavy = build_sidechain_curve(kick_steps, depth=0.84, release_sec=0.095)
    sc_medium = build_sidechain_curve(kick_steps, depth=0.55, release_sec=0.080)

    bass_bus = biquad_stereo(bass_bus, 'hp', 42.0, q=0.75)
    bass_bus = biquad_stereo(bass_bus, 'peak', 780.0, q=1.1, gain_db=2.0) * sc_heavy

    pad_bus = biquad_stereo(pad_bus, 'hp', 210.0, q=0.75)
    pad_bus = biquad_stereo(pad_bus, 'lp', 5800.0, q=0.75) * sc_heavy
    pad_bus = apply_hall_reverb(pad_bus, decay_sec=1.6, wet=0.26)

    arp_bus = biquad_stereo(arp_bus, 'hp', 360.0, q=0.75)
    arp_bus = biquad_stereo(arp_bus, 'lp', 7500.0, q=0.75)
    arp_bus = apply_pingpong_delay(arp_bus, delay_sec=STEP_SEC * 3.0, feedback=0.36, wet=0.30) * sc_medium

    # Lead 总线：丝滑高切 6.8kHz + 柔和 3.0kHz 保护 + 乒乓延迟 + 温暖大厅混响，彻底杜绝刺耳！
    lead_bus = biquad_stereo(lead_bus, 'hp', 220.0, q=0.75)
    lead_bus = biquad_stereo(lead_bus, 'lp', 6800.0, q=0.75)
    lead_bus = biquad_stereo(lead_bus, 'peak', 3000.0, q=1.1, gain_db=-2.0)
    lead_bus = apply_pingpong_delay(lead_bus, delay_sec=STEP_SEC * 3.0, feedback=0.32, wet=0.25)
    lead_bus = apply_hall_reverb(lead_bus, decay_sec=1.40, wet=0.22) * build_sidechain_curve(kick_steps, depth=0.34, release_sec=0.075)

    drums_hi = biquad_stereo(drums_bus, 'hp', 420.0, q=0.75)
    drums_room = apply_hall_reverb(drums_hi, decay_sec=0.50, wet=0.12) - drums_hi
    drums_mix = drums_bus + drums_room * 0.38

    full_mix = (
        drums_mix * 1.24
        + bass_bus * 1.04
        + pad_bus * 0.64
        + arp_bus * 0.74
        + lead_bus * 0.88
        + fx_bus * 0.86
    )

    return master_chain(full_mix)


def save_wav_and_mp3(audio: np.ndarray, out_mp3: str):
    os.makedirs(os.path.dirname(out_mp3), exist_ok=True)
    tmp_wav = out_mp3 + '.tmp.wav'
    pcm = np.clip(audio * 32767.0, -32768, 32767).astype('<i2')
    with wave.open(tmp_wav, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    cmd = [
        'ffmpeg', '-y', '-loglevel', 'error',
        '-i', tmp_wav,
        '-codec:a', 'libmp3lame', '-b:a', '192k', '-ar', str(SR),
        out_mp3
    ]
    subprocess.run(cmd, check=True)
    try:
        os.remove(tmp_wav)
    except OSError:
        pass
    size_kb = os.path.getsize(out_mp3) / 1024.0
    print(f'Rendered v2 OK: {out_mp3} ({TOTAL_SEC:.2f}s with smooth outro, {size_kb:.1f} KB)')


if __name__ == '__main__':
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_file = os.path.join(root_dir, 'public', 'audio', 'bgm_council.mp3')
    print(f'Composing v2: {MAIN_BARS}+{OUTRO_BARS} bars @ {BPM:.0f} BPM ({TOTAL_SEC:.2f}s)...')
    audio = compose_and_render()
    save_wav_and_mp3(audio, out_file)
