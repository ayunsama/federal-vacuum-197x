# 角色自定义克隆声源目录（`tts/voices/`）

本游戏内置了 **23 位角色**（主席团 7 席 + 12 位中枢配角 + 4 类通用副手）的 **Breeze TTS 2.0 Voice Design 自然语言声线档案**，**不放任何音频文件也能直接分角色配音**。

如果你想为某个特定角色加载**自定义参考声源（零样本声音克隆 + 情绪导演）**，只需把 3～10 秒清晰人声放进本目录，按角色代号命名即可自动生效：

| 角色 | 音频文件名 | 同名参考台词文本（必填，与音频逐字一致） |
|---|---|---|
| 亚历山德拉·格雷戈里 | `gregory.wav` | `gregory.txt` |
| 露西娅·凯恩 | `kane.wav` | `kane.txt` |
| 玛格丽特·霍恩 | `horn.wav` | `horn.txt` |
| 维多利亚·兰伯特 | `lambert.wav` | `lambert.txt` |
| 埃琳娜·莫罗 | `moro.wav` | `moro.txt` |
| 海因里希·克劳斯 | `klaus.wav` | `klaus.txt` |
| 帕维尔·斯通 | `stone.wav` | `stone.txt` |
| 中枢配角 / 通用副手 | `hopkins.wav` / `aide.wav` 等 | 对应 `.txt` |

> 放入后无需重启游戏，下次该角色发言时后端会自动检测到 `.wav` + `.txt` 并自动切换为 Breeze TTS 2.0 零样本声源克隆模式。
