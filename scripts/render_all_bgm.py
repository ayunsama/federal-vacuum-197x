#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
《联邦真空 197X》其余 3 首高精度离线 DSP 原创配乐母带渲染器（与 council v2 同级母带水准）
100% 原创旋律、和声与程序合成（零版权风险、零 8-bit 机器音、纯正自然小调、自然收束尾奏）：
  1. bgm_ambient.mp3  — 寻常 · 深夜政务（68 BPM · D 自然小调 · 温暖大提琴弦乐 + 柔润钢琴 + 168h 钟摆）
  2. bgm_dispute.mp3  — 争执 · 密室交锋（112 BPM · C 自然小调 · 暗涌低音脉冲 + 心悸战鼓 + 悬疑钢琴切分）
  3. bgm_wargame.mp3  — 首都军推 · 戒严沙盘（128 BPM · E 自然小调 · 冷战行军军鼓 + 厚重战地铜管 + 加密短波电码）
"""

import math
import os
import subprocess
import wave
import numpy as np

from render_council_bgm import (
    SR,
    RNG,
    midi_to_hz,
    blep_saw,
    blep_pulse,
    biquad_process_mono,
    biquad_stereo,
    dynamic_lp_note,
    add_stereo,
    make_punchy_kick,
    make_snare_clap,
    make_hihat,
    make_crash_impact,
    make_warm_supersaw,
    make_rolling_bass_note,
    apply_pingpong_delay,
    apply_hall_reverb,
)


def make_felt_piano(midi: float, dur_sec: float, vel: float = 0.85, pan: float = 0.0) -> np.ndarray:
    """温润弱音毛毡钢琴（无塑料感：正弦基频 + 温暖二三泛音 + 极轻木槌敲击瞬态）"""
    release = 0.55
    total = dur_sec + release
    n = int(SR * total)
    t = np.arange(n, dtype=np.float64) / SR
    hz = midi_to_hz(midi)

    # 3 路极其轻微失谐弦（模拟真实钢琴三根琴弦共鸣）
    sig = np.zeros(n, dtype=np.float64)
    for det in (-0.018, 0.0, 0.018):
        f = hz * (2.0 ** (det / 12.0))
        sig += (
            np.sin(2.0 * math.pi * f * t) * 0.68
            + np.sin(2.0 * math.pi * f * 2.0 * t) * (0.24 * np.exp(-t / 0.85))
            + np.sin(2.0 * math.pi * f * 3.0 * t) * (0.09 * np.exp(-t / 0.42))
        )
    sig /= 3.0
    # 毛毡琴槌极轻瞬态
    hammer = RNG.standard_normal(n) * np.exp(-t / 0.008) * 0.08
    hammer = biquad_process_mono(hammer.astype(np.float32), 'bp', 950.0, q=1.2)

    att = np.minimum(1.0, t / 0.010)
    decay = np.exp(-t / max(0.55, dur_sec * 0.85))
    rel = np.where(t > dur_sec, np.exp(-(t - dur_sec) / 0.22), 1.0)
    fade = np.clip((total - t) / 0.015, 0.0, 1.0)
    mono = ((sig * 0.92 + hammer) * att * decay * rel * fade * vel).astype(np.float32)

    g_l = math.cos((pan + 1.0) * math.pi * 0.25)
    g_r = math.sin((pan + 1.0) * math.pi * 0.25)
    st = np.stack([mono * g_l, mono * g_r], axis=1)
    return biquad_stereo(st, 'lp', min(4200.0, hz * 5.2), q=0.72)


def make_clock_tick(strong: bool = True) -> np.ndarray:
    """精致老式官邸机械摆钟嘀嗒声"""
    n = int(SR * 0.045)
    t = np.arange(n, dtype=np.float64) / SR
    fc = 2600.0 if strong else 1950.0
    raw = (RNG.standard_normal(n) * 0.55 + np.sin(2.0 * math.pi * fc * t) * 0.45) * np.exp(-t / 0.0065)
    sig = biquad_process_mono(raw.astype(np.float32), 'bp', fc, q=3.2)
    pan = -0.22 if strong else 0.22
    return np.stack([sig * math.cos((pan + 1.0) * math.pi * 0.25), sig * math.sin((pan + 1.0) * math.pi * 0.25)], axis=1)


def make_deep_timpani(midi: float = 38.0, dur_sec: float = 0.65) -> np.ndarray:
    """电影级低音定音鼓 / 心悸闷鼓"""
    n = int(SR * dur_sec)
    t = np.arange(n, dtype=np.float64) / SR
    hz = midi_to_hz(midi)
    f = hz * (1.0 + 0.55 * np.exp(-t / 0.032))
    body = np.sin(2.0 * math.pi * np.cumsum(f) / SR) * np.minimum(1.0, t / 0.006) * np.exp(-t / 0.26)
    hit = biquad_process_mono((RNG.standard_normal(n) * np.exp(-t / 0.014)).astype(np.float32), 'lp', 650.0, q=0.9)
    mono = np.tanh((body * 0.95 + hit * 0.28) * 1.25).astype(np.float32)
    return np.stack([mono, mono], axis=1) * 0.85


def make_cold_brass(midi: float, dur_sec: float, brightness: float = 2100.0) -> np.ndarray:
    """庄严厚重冷战法国号 / 战地铜管（温暖中低频，带缓慢铜管膨胀起音，零尖刺）"""
    release = 0.25
    total = dur_sec + release
    n = int(SR * total)
    t = np.arange(n, dtype=np.float64) / SR
    hz = midi_to_hz(midi)

    st = np.zeros((n, 2), dtype=np.float64)
    for det, pan in [(-0.07, -0.42), (-0.025, -0.18), (0.0, 0.0), (0.025, 0.18), (0.07, 0.42)]:
        dt = np.full(n, hz * (2.0 ** (det / 12.0)) / SR, dtype=np.float64)
        ph = (RNG.uniform(0, 1) + np.cumsum(dt)) % 1.0
        w = blep_saw(ph, dt) * 0.72 + np.sin(2.0 * math.pi * ph) * 0.28
        st[:, 0] += w * math.cos((pan + 1.0) * math.pi * 0.25)
        st[:, 1] += w * math.sin((pan + 1.0) * math.pi * 0.25)
    st /= math.sqrt(5.0)

    # 铜管呼吸膨胀包络
    att = np.minimum(1.0, t / 0.085)
    rel = np.where(t > dur_sec, np.exp(-(t - dur_sec) / 0.10), 1.0)
    fade = np.clip((total - t) / 0.010, 0.0, 1.0)
    st = (st * (att * rel * fade)[:, None]).astype(np.float32)
    # 先用中亮滤波再与低通交错模拟铜管吹响张力
    hi = biquad_stereo(st, 'lp', brightness, q=0.95)
    lo = biquad_stereo(st, 'lp', 680.0, q=0.75)
    swell = np.clip(t / 0.18, 0.0, 1.0) * np.exp(-np.maximum(0.0, t - dur_sec * 0.65) / 0.45)
    w_s = swell[:, None].astype(np.float32)
    return (hi * w_s + lo * (1.0 - w_s * 0.65)).astype(np.float32)


def make_morse_beep(dur_sec: float = 0.06, freq: float = 1120.0) -> np.ndarray:
    """远景加密短波电报轻音"""
    n = int(SR * dur_sec)
    t = np.arange(n, dtype=np.float64) / SR
    env = np.minimum(1.0, t / 0.005) * np.minimum(1.0, (dur_sec - t) / 0.006)
    m = (np.sin(2.0 * math.pi * freq * t) * env).astype(np.float32)
    return np.stack([m * 0.45, m * 0.85], axis=1)


def master_track(st: np.ndarray, main_end: int, target_rms: float = 0.21, fade_out_sec: float = 2.0) -> np.ndarray:
    x = biquad_stereo(st, 'hp', 28.0, q=0.707)
    x = biquad_stereo(x, 'ls', 85.0, q=0.75, gain_db=1.8)
    x = biquad_stereo(x, 'peak', 300.0, q=1.1, gain_db=-1.5)
    x = biquad_stereo(x, 'peak', 3100.0, q=1.0, gain_db=-1.8)
    x = biquad_stereo(x, 'hs', 10500.0, q=0.75, gain_db=1.0)

    mid = (x[:, 0] + x[:, 1]) * 0.5
    side = (x[:, 0] - x[:, 1]) * 0.5
    side_hi = biquad_process_mono(side, 'hp', 140.0, q=0.75) * 1.12
    x = np.stack([mid + side_hi, mid - side_hi], axis=1)

    rms = float(np.sqrt(np.mean(x[:main_end] ** 2)) + 1e-8)
    x = x * (target_rms / rms)
    x = np.tanh(x * 1.08) / math.tanh(1.08)
    peak = float(np.max(np.abs(x)) + 1e-8)
    x = x * (0.91 / peak)

    fin = int(0.020 * SR)
    x[:fin] *= np.linspace(0.0, 1.0, fin, dtype=np.float32)[:, None]
    fout = int(fade_out_sec * SR)
    u = np.linspace(0.0, 1.0, fout, dtype=np.float32)
    x[-fout:] *= ((1.0 - u) ** 1.65)[:, None]
    return x.astype(np.float32)


def export_mp3(audio: np.ndarray, out_mp3: str, label: str):
    os.makedirs(os.path.dirname(out_mp3), exist_ok=True)
    tmp_wav = out_mp3 + '.tmp.wav'
    pcm = np.clip(audio * 32767.0, -32768, 32767).astype('<i2')
    with wave.open(tmp_wav, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error', '-i', tmp_wav,
        '-codec:a', 'libmp3lame', '-b:a', '192k', '-ar', str(SR), out_mp3
    ], check=True)
    try:
        os.remove(tmp_wav)
    except OSError:
        pass
    print(f'Rendered [{label}]: {out_mp3} ({len(audio)/SR:.2f}s, {os.path.getsize(out_mp3)/1024:.1f} KB)')


# ================= 1. 寻常 · 深夜政务 (ambient, 68 BPM, D 自然小调) =================

def render_ambient() -> np.ndarray:
    bpm = 68.0
    beat = 60.0 / bpm
    step = beat / 2.0  # 8 分音符
    main_bars = 16
    outro_bars = 2
    total_samples = int(round((main_bars + outro_bars) * 8 * step * SR))

    pad_bus = np.zeros((total_samples, 2), dtype=np.float32)
    piano_bus = np.zeros((total_samples, 2), dtype=np.float32)
    perc_bus = np.zeros((total_samples, 2), dtype=np.float32)

    tick_hi = make_clock_tick(True)
    tick_lo = make_clock_tick(False)
    timp = make_deep_timpani(38.0, 0.85)

    # D 自然小调深夜政务和声进行：Dm -> Bb -> C -> Am -> Gm -> Dm -> Bb -> Am (×2)
    chords = [
        [38, 50, 57, 62, 65], [34, 46, 53, 58, 62], [36, 48, 55, 60, 64], [33, 45, 52, 57, 60],
        [43, 50, 55, 58, 62], [38, 50, 57, 62, 65], [34, 46, 53, 58, 62], [33, 45, 52, 57, 64],
    ] * 2

    for bar in range(main_bars):
        b_idx = int(round(bar * 8 * step * SR))
        # 温暖低沉大提琴弦乐铺底
        for m in chords[bar]:
            w = make_warm_supersaw(
                m, 8 * step * 1.02, n_voices=5, detune_semitones=0.07,
                attack=0.38, release=0.65, fc_start=1280.0 if bar >= 8 else 980.0,
                fc_end=620.0, f_decay=1.6, q=0.75, sub_level=0.0, stereo_width=0.75
            )
            add_stereo(pad_bus, b_idx, w, gain=0.14 if m < 45 else 0.11)
        if bar % 2 == 0:
            add_stereo(perc_bus, b_idx, timp, gain=0.22)
        # 168 小时老式机械钟摆（每拍极克制轻敲）
        for beat_i in range(4):
            t_idx = int(round((bar * 8 + beat_i * 2) * step * SR))
            add_stereo(perc_bus, t_idx, tick_hi if beat_i % 2 == 0 else tick_lo, gain=0.16)

    # 沉静孤寂的弱音毛毡钢琴旋律（D4–F5 黄金温暖区）
    piano_notes = [
        # 前 8 小节（静谧审卷）
        (0, 0, 3.0, 69), (0, 3, 2.5, 65), (0, 6, 2.0, 62),
        (1, 0, 3.5, 65), (1, 4, 3.5, 62),
        (2, 0, 3.0, 64), (2, 3, 2.5, 67), (2, 6, 2.0, 64),
        (3, 0, 4.0, 69), (3, 5, 3.0, 64),
        (4, 0, 3.0, 70), (4, 3, 2.5, 69), (4, 6, 2.0, 67),
        (5, 0, 3.5, 69), (5, 4, 3.5, 65),
        (6, 0, 3.0, 65), (6, 3, 2.5, 64), (6, 6, 2.0, 62),
        (7, 0, 5.5, 64),
        # 后 8 小节（深沉思索，高一点点层次）
        (8, 0, 3.0, 74), (8, 3, 2.5, 72), (8, 6, 2.0, 69),
        (9, 0, 3.0, 70), (9, 3, 2.5, 69), (9, 6, 2.0, 65),
        (10, 0, 3.0, 67), (10, 3, 2.5, 69), (10, 6, 2.0, 72),
        (11, 0, 4.5, 69), (11, 5, 2.5, 64),
        (12, 0, 3.0, 70), (12, 3, 2.5, 72), (12, 6, 2.0, 74),
        (13, 0, 3.5, 72), (13, 4, 3.5, 69),
        (14, 0, 3.0, 67), (14, 3, 2.5, 65), (14, 6, 2.0, 64),
        (15, 0, 4.5, 64), (15, 5, 2.5, 62),
    ]
    for b, p, d, m in piano_notes:
        idx = int(round((b * 8 + p) * step * SR))
        pan = math.sin((b * 8 + p) * 0.4) * 0.25
        add_stereo(piano_bus, idx, make_felt_piano(m, d * step, vel=0.82, pan=pan), gain=0.62)

    # Outro 2 小节：温暖 Dm 主和弦 + 最后一记钟摆与钢琴主音 D5 自然淡出
    outro_idx = int(round(main_bars * 8 * step * SR))
    for m in [38, 50, 57, 62]:
        add_stereo(pad_bus, outro_idx, make_warm_supersaw(m, 3.6, n_voices=5, detune_semitones=0.06, attack=0.25, release=2.2, fc_start=1100.0, fc_end=520.0, f_decay=1.8, q=0.75, sub_level=0.0), gain=0.14)
    add_stereo(piano_bus, outro_idx, make_felt_piano(62, 3.5, vel=0.78, pan=0.0), gain=0.62)
    add_stereo(perc_bus, outro_idx, tick_hi, gain=0.14)

    pad_bus = apply_hall_reverb(biquad_stereo(pad_bus, 'lp', 3200.0, q=0.72), decay_sec=2.1, wet=0.34)
    piano_bus = apply_hall_reverb(piano_bus, decay_sec=1.9, wet=0.32)
    mix = pad_bus * 0.92 + piano_bus * 1.05 + perc_bus * 0.72
    return master_track(mix, outro_idx, target_rms=0.17, fade_out_sec=2.8)


# ================= 2. 争执 · 密室交锋 (dispute, 112 BPM, C 自然小调) =================

def render_dispute() -> np.ndarray:
    bpm = 112.0
    beat = 60.0 / bpm
    step = beat / 4.0  # 16 分音符
    main_bars = 24
    outro_bars = 2
    total_samples = int(round((main_bars + outro_bars) * 16 * step * SR))

    drums_bus = np.zeros((total_samples, 2), dtype=np.float32)
    bass_bus = np.zeros((total_samples, 2), dtype=np.float32)
    pad_bus = np.zeros((total_samples, 2), dtype=np.float32)
    piano_bus = np.zeros((total_samples, 2), dtype=np.float32)

    timp_c = make_deep_timpani(36.0, 0.45)
    timp_g = make_deep_timpani(43.0, 0.36)
    snare = make_snare_clap(tight=True)
    hat_c = make_hihat(False, pan=0.25)
    hat_o = make_hihat(True, pan=-0.28)
    tick_hi = make_clock_tick(True)

    # C 自然小调紧绷悬疑进行：Cm -> Ab -> Fm -> G (×6 递增张力)
    roots = [36, 36, 44, 43, 36, 41, 44, 43] * 3
    chords = {
        36: [48, 55, 60, 63],  # Cm
        44: [44, 51, 56, 60],  # Ab
        41: [41, 48, 53, 56],  # Fm
        43: [43, 50, 55, 58],  # Gm（纯正自然小调，冷峻不怪异）
    }

    for bar in range(main_bars):
        sec = bar // 8  # 0=潜伏, 1=逼问, 2=正面摊牌
        root = roots[bar]
        b_idx = int(round(bar * 16 * step * SR))

        # 暗涌弦乐铺底
        if bar % 2 == 0:
            for m in chords[root]:
                w = make_warm_supersaw(
                    m, 32 * step * 0.98, n_voices=5, detune_semitones=0.075,
                    attack=0.14, release=0.35, fc_start=1450.0 + sec * 520.0,
                    fc_end=680.0, f_decay=1.1, q=0.82, sub_level=0.0
                )
                add_stereo(pad_bus, b_idx, w, gain=0.11 + sec * 0.02)

        for pos in range(16):
            idx = int(round((bar * 16 + pos) * step * SR))
            # 紧绷 8 分/16 分暗涌低音脉冲
            if pos % 2 == 0:
                acc = 1.0 if pos in (0, 6, 12) else 0.65
                jump = 12 if (sec >= 1 and pos in (6, 14)) else (7 if pos == 10 else 0)
                add_stereo(bass_bus, idx, make_rolling_bass_note(root + jump, step * 1.45, accent=acc), gain=0.72 + sec * 0.08)

            # 心悸定音鼓切分（0, 6, 10 拍强烈悬疑压迫）
            if pos in (0, 6) or (sec >= 1 and pos == 10):
                add_stereo(drums_bus, idx, timp_c if pos == 0 else timp_g, gain=0.86 if pos == 0 else 0.58)
            if pos in (4, 12) and sec >= 1:
                add_stereo(drums_bus, idx, snare, gain=0.45 + sec * 0.14)
            if pos % 4 == 2:
                add_stereo(drums_bus, idx, hat_o if sec == 2 else tick_hi, gain=0.28)
            elif pos % 2 == 1 and sec >= 1:
                add_stereo(drums_bus, idx, hat_c, gain=0.18)

        # 冷峻悬疑钢琴单音点刺（C4–G5 严格自然小调）
        riff = {
            0: 60, 3: 63, 6: 67, 10: 65, 12: 63, 14: 62
        } if bar % 2 == 0 else {
            0: 67, 3: 65, 6: 63, 10: 62, 12: 60, 14: 67
        }
        for pos, m in riff.items():
            if sec == 0 and pos in (3, 14):
                continue
            idx = int(round((bar * 16 + pos) * step * SR))
            add_stereo(piano_bus, idx, make_felt_piano(m + (12 if sec == 2 and pos in (0, 6) else 0), step * 2.6, vel=0.86, pan=-0.25 if pos < 8 else 0.25), gain=0.58)

    # Outro 2 小节：一记低沉 Cm 定音鼓 + 钢琴主音落地自然淡出
    outro_idx = int(round(main_bars * 16 * step * SR))
    add_stereo(drums_bus, outro_idx, timp_c, gain=0.88)
    for m in chords[36]:
        add_stereo(pad_bus, outro_idx, make_warm_supersaw(m, 2.4, n_voices=5, detune_semitones=0.07, attack=0.06, release=1.6, fc_start=1800.0, fc_end=600.0, f_decay=1.1, q=0.78, sub_level=0.0), gain=0.14)
    add_stereo(piano_bus, outro_idx, make_felt_piano(60, 2.8, vel=0.85, pan=0.0), gain=0.64)

    pad_bus = apply_hall_reverb(biquad_stereo(pad_bus, 'hp', 170.0, q=0.75), decay_sec=1.65, wet=0.28)
    piano_bus = apply_pingpong_delay(piano_bus, delay_sec=step * 3.0, feedback=0.30, wet=0.24)
    piano_bus = apply_hall_reverb(piano_bus, decay_sec=1.5, wet=0.24)
    mix = drums_bus * 1.05 + bass_bus * 0.92 + pad_bus * 0.78 + piano_bus * 0.95
    return master_track(mix, outro_idx, target_rms=0.21, fade_out_sec=2.2)


# ================= 3. 首都军推 · 戒严沙盘 (wargame, 128 BPM, E 自然小调) =================

def render_wargame() -> np.ndarray:
    bpm = 128.0
    beat = 60.0 / bpm
    step = beat / 4.0  # 16 分音符
    main_bars = 24
    outro_bars = 2
    total_samples = int(round((main_bars + outro_bars) * 16 * step * SR))

    drums_bus = np.zeros((total_samples, 2), dtype=np.float32)
    bass_bus = np.zeros((total_samples, 2), dtype=np.float32)
    brass_bus = np.zeros((total_samples, 2), dtype=np.float32)
    pad_bus = np.zeros((total_samples, 2), dtype=np.float32)
    fx_bus = np.zeros((total_samples, 2), dtype=np.float32)

    kick = make_punchy_kick(1.02)
    snare_march = make_snare_clap(tight=True)
    snare_full = make_snare_clap(tight=False)
    hat_c = make_hihat(False, pan=-0.25)
    hat_o = make_hihat(True, pan=0.30)
    crash = make_crash_impact(long_tail=False)
    crash_outro = make_crash_impact(long_tail=True)
    morse_dot = make_morse_beep(0.05, 1140.0)
    morse_dash = make_morse_beep(0.13, 1140.0)

    # E 自然小调铁血军推进行：Em -> Em -> C -> D -> Em -> G -> C -> Bm (×3)
    roots = [40, 40, 36, 38, 40, 43, 36, 35] * 3
    chords = {
        40: [52, 55, 59, 64],  # Em
        36: [48, 55, 60, 64],  # C
        38: [50, 57, 62, 66],  # D
        43: [55, 59, 62, 67],  # G
        35: [47, 54, 59, 62],  # Bm
    }

    for bar in range(main_bars):
        sec = bar // 8  # 0=集结, 1=装甲推进, 2=全线戒严总攻
        root = roots[bar]
        b_idx = int(round(bar * 16 * step * SR))

        if bar in (8, 16):
            add_stereo(fx_bus, b_idx, crash, gain=0.82)

        # 低沉冷峻战地弦乐和声墙
        for m in chords[root]:
            w = make_warm_supersaw(
                m, 16 * step * 0.98, n_voices=5, detune_semitones=0.08,
                attack=0.04, release=0.22, fc_start=2100.0 + sec * 550.0,
                fc_end=880.0, f_decay=0.55, q=0.85, sub_level=0.0
            )
            add_stereo(pad_bus, b_idx, w, gain=0.11 + sec * 0.02)

        # 铁血行军军鼓 + 重装低鼓 + 加密短波电报
        for pos in range(16):
            idx = int(round((bar * 16 + pos) * step * SR))
            if pos in (0, 8) or (sec >= 1 and pos == 10):
                add_stereo(drums_bus, idx, kick, gain=0.92 if pos in (0, 8) else 0.72)
            # 经典军鼓行军节奏（4, 12 主拍 + 11, 14, 15 军事滚奏加花）
            if pos in (4, 12):
                add_stereo(drums_bus, idx, snare_full, gain=0.82)
            elif pos in (7, 14, 15) and (sec >= 1 or bar % 2 == 1):
                add_stereo(drums_bus, idx, snare_march, gain=0.45 if pos == 7 else 0.62)
            elif bar % 4 == 3 and pos in (13, 14, 15):
                add_stereo(drums_bus, idx, snare_march, gain=0.58 + (pos - 13) * 0.12)

            if pos % 4 == 2:
                add_stereo(drums_bus, idx, hat_o if sec == 2 else hat_c, gain=0.34 if sec == 2 else 0.24)
            elif pos % 2 == 1 and sec >= 1:
                add_stereo(drums_bus, idx, hat_c, gain=0.18)

            # 装甲推进 8 分重低音 Ostinato
            if pos % 2 == 0:
                jump = 12 if pos in (6, 14) else (7 if pos == 10 else 0)
                add_stereo(bass_bus, idx, make_rolling_bass_note(root + jump, step * 1.4, accent=0.95 if pos % 4 == 0 else 0.65), gain=0.84)

            # 远景冷战加密短波莫尔斯电码点缀
            if bar % 2 == 0 and pos in (2, 4):
                add_stereo(fx_bus, idx, morse_dot, gain=0.09)
            elif bar % 2 == 0 and pos == 11:
                add_stereo(fx_bus, idx, morse_dash, gain=0.09)

        # 战地法国号 / 重铜管主题号令（严格 E 自然小调中低音区 E3–E5，威严厚重零尖刺！）
        brass_seq = [
            (0, 6.0, 52), (8, 4.0, 55), (12, 3.5, 59),  # bar%4==0: E -> G -> B
            (0, 6.0, 64), (8, 4.0, 62), (12, 3.5, 59),  # bar%4==1: E4 -> D4 -> B3
            (0, 6.0, 60), (8, 4.0, 59), (12, 3.5, 55),  # bar%4==2: C4 -> B3 -> G3
            (0, 8.0, 57), (8, 7.0, 59),                 # bar%4==3: A3 -> B3
        ]
        b_mod = bar % 4
        if b_mod == 0:
            notes_here = [(0, 6.0, 52), (8, 4.0, 55), (12, 3.5, 59)]
        elif b_mod == 1:
            notes_here = [(0, 6.0, 64), (8, 4.0, 62), (12, 3.5, 59)]
        elif b_mod == 2:
            notes_here = [(0, 6.0, 60), (8, 4.0, 59), (12, 3.5, 55)]
        else:
            notes_here = [(0, 7.5, 57), (8, 7.0, 59)]

        for pos, d_steps, m in notes_here:
            idx = int(round((bar * 16 + pos) * step * SR))
            oct_up = 12 if sec == 2 else 0
            add_stereo(brass_bus, idx, make_cold_brass(m + oct_up, d_steps * step, brightness=2100.0 + sec * 350.0), gain=0.44)
            if sec == 2:
                # 终段叠低八度厚重长号支撑
                add_stereo(brass_bus, idx, make_cold_brass(m, d_steps * step, brightness=1550.0), gain=0.34)

    # Outro 2 小节：沉稳战鼓 + Em 铜管长音落槌 + 吊镲自然淡出
    outro_idx = int(round(main_bars * 16 * step * SR))
    add_stereo(drums_bus, outro_idx, kick, gain=0.95)
    add_stereo(fx_bus, outro_idx, crash_outro, gain=0.78)
    for m in chords[40]:
        add_stereo(pad_bus, outro_idx, make_warm_supersaw(m, 2.2, n_voices=5, detune_semitones=0.07, attack=0.04, release=1.6, fc_start=2400.0, fc_end=700.0, f_decay=1.0, q=0.80, sub_level=0.0), gain=0.14)
    add_stereo(brass_bus, outro_idx, make_cold_brass(52, 2.0, brightness=1900.0), gain=0.48)
    add_stereo(brass_bus, outro_idx, make_cold_brass(64, 2.0, brightness=2100.0), gain=0.36)

    pad_bus = apply_hall_reverb(biquad_stereo(pad_bus, 'hp', 175.0, q=0.75), decay_sec=1.55, wet=0.25)
    brass_bus = apply_hall_reverb(biquad_stereo(brass_bus, 'hp', 160.0, q=0.75), decay_sec=1.65, wet=0.28)
    mix = drums_bus * 1.15 + bass_bus * 0.94 + pad_bus * 0.68 + brass_bus * 0.92 + fx_bus * 0.80
    return master_track(mix, outro_idx, target_rms=0.23, fade_out_sec=2.1)


if __name__ == '__main__':
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    audio_dir = os.path.join(root_dir, 'public', 'audio')
    print('Rendering 1/3: bgm_ambient.mp3 ...')
    export_mp3(render_ambient(), os.path.join(audio_dir, 'bgm_ambient.mp3'), 'ambient')
    print('Rendering 2/3: bgm_dispute.mp3 ...')
    export_mp3(render_dispute(), os.path.join(audio_dir, 'bgm_dispute.mp3'), 'dispute')
    print('Rendering 3/3: bgm_wargame.mp3 ...')
    export_mp3(render_wargame(), os.path.join(audio_dir, 'bgm_wargame.mp3'), 'wargame')
    print('All 3 tracks rendered successfully!')
