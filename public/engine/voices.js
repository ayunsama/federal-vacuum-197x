/**
 * 《联邦真空 197X》全角色声线档案库（供前后端通用）
 * - breezeDesign：Breeze TTS 2.0 Voice Design 自然语言声线设定（免参考音频即可生成独立声线，并实时叠加台词神态）
 * - edgeVoice / edgeRate / edgePitch：本机已装 Edge-TTS 多声线映射
 * - browserPitch / browserRate：公网纯静态模式下 Web Speech API 兜底参数
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.FedVoices = factory()
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const PROFILES = {
    // 主席团七席
    gregory: {
      name: '亚历山德拉·格雷戈里',
      gender: 'female',
      seed: 197401,
      breezeDesign: '成熟冷静的中年女性高级官员声音，咬字清晰克制，语速沉稳不急不躁，带有中央书记处主持大局的威严与分寸感。',
      edgeVoice: 'zh-CN-XiaoxiaoNeural',
      edgeRate: '-4%',
      edgePitch: '-6Hz',
      browserPitch: 0.92,
      browserRate: 0.96
    },
    kane: {
      name: '露西娅·凯恩',
      gender: 'female',
      seed: 197402,
      breezeDesign: '低沉冷冽、极具压迫感的女性情报首脑嗓音，语速偏慢、停顿精准，尾音带着淡淡的审视与寒意。',
      edgeVoice: 'zh-CN-XiaoyiNeural',
      edgeRate: '-10%',
      edgePitch: '-14Hz',
      browserPitch: 0.82,
      browserRate: 0.9
    },
    horn: {
      name: '玛格丽特·霍恩',
      gender: 'female',
      seed: 197403,
      breezeDesign: '干练果决、铿锵有力的女性高级将领声音，音色偏中低音、吐字利落短促，毫无多余客套，充满军旅纪律感。',
      edgeVoice: 'zh-CN-liaoning-XiaobeiNeural',
      edgeRate: '+4%',
      edgePitch: '-10Hz',
      browserPitch: 0.86,
      browserRate: 1.04
    },
    lambert: {
      name: '维多利亚·兰伯特',
      gender: 'female',
      seed: 197404,
      breezeDesign: '优雅精明、略带官僚疏离感的女性政务院技术官僚嗓音，条理清晰、平缓理性，像在宣读预算与外交备忘录。',
      edgeVoice: 'zh-CN-shaanxi-XiaoniNeural',
      edgeRate: '-2%',
      edgePitch: '-2Hz',
      browserPitch: 0.98,
      browserRate: 0.98
    },
    moro: {
      name: '埃琳娜·莫罗',
      gender: 'female',
      seed: 197405,
      breezeDesign: '清亮坚定、富有鼓动与广播质感的中青年女性宣传部长嗓音，吐字圆润标准，带有演讲家的感染力。',
      edgeVoice: 'zh-CN-XiaoxiaoNeural',
      edgeRate: '+3%',
      edgePitch: '+6Hz',
      browserPitch: 1.08,
      browserRate: 1.02
    },
    klaus: {
      name: '海因里希·克劳斯',
      gender: 'male',
      seed: 197406,
      breezeDesign: '苍老厚重、略带沙哑的年长男性老元帅声音，语速缓慢沉重，字字斟酌，充满老革命元老的沧桑与分量。',
      edgeVoice: 'zh-CN-YunjianNeural',
      edgeRate: '-12%',
      edgePitch: '-14Hz',
      browserPitch: 0.72,
      browserRate: 0.88
    },
    stone: {
      name: '帕维尔·斯通',
      gender: 'male',
      seed: 197407,
      breezeDesign: '粗犷浑厚、直率硬朗的中年男性工业区领袖与工会代表嗓音，底气十足、音量饱满，带着重工业城市的硬脾气。',
      edgeVoice: 'zh-CN-YunyangNeural',
      edgeRate: '+2%',
      edgePitch: '-8Hz',
      browserPitch: 0.8,
      browserRate: 1.02
    },

    // 12 位中枢配角
    hopkins: {
      name: '亚瑟·霍普金斯',
      gender: 'male',
      seed: 197411,
      breezeDesign: '疲惫紧张但严谨的男性主治保健医生声音，语气温和低沉、语速微促。',
      edgeVoice: 'zh-CN-YunxiNeural',
      edgeRate: '-4%',
      edgePitch: '-4Hz',
      browserPitch: 0.9,
      browserRate: 0.96
    },
    finch: {
      name: '沃尔特·芬奇',
      gender: 'male',
      seed: 197412,
      breezeDesign: '审慎警惕、老练圆滑的男性中央电话总局局长声音，压低嗓音、语速克制。',
      edgeVoice: 'zh-CN-YunxiNeural',
      edgeRate: '+4%',
      edgePitch: '+2Hz',
      browserPitch: 0.96,
      browserRate: 1.02
    },
    manning: {
      name: '理查德·曼宁',
      gender: 'male',
      seed: 197413,
      breezeDesign: '威严沉稳的年长男性总参谋长嗓音，吐字铿锵、刚毅守法。',
      edgeVoice: 'zh-CN-YunjianNeural',
      edgeRate: '-4%',
      edgePitch: '-8Hz',
      browserPitch: 0.80,
      browserRate: 0.96
    },
    doyle: {
      name: '雷蒙德·道尔',
      gender: 'male',
      seed: 197414,
      breezeDesign: '圆滑老练、略带江湖气的男性首都警察局长声音，说话留有余地。',
      edgeVoice: 'zh-CN-YunyangNeural',
      edgeRate: '-2%',
      edgePitch: '-4Hz',
      browserPitch: 0.86,
      browserRate: 0.98
    },
    winston: {
      name: '克莱尔·温斯顿',
      gender: 'female',
      seed: 197415,
      breezeDesign: '干练冷静、条理清晰的知性女性中央书记处机要处长声音，咬字精准。',
      edgeVoice: 'zh-CN-XiaoxiaoNeural',
      edgeRate: '+0%',
      edgePitch: '-2Hz',
      browserPitch: 0.96,
      browserRate: 1.0
    },
    kruger: {
      name: '马丁·克鲁格',
      gender: 'male',
      seed: 197416,
      breezeDesign: '冷硬肃杀、不苟言笑的男性内卫旅军官嗓音，吐字干脆锋利。',
      edgeVoice: 'zh-CN-YunjianNeural',
      edgeRate: '+2%',
      edgePitch: '-10Hz',
      browserPitch: 0.78,
      browserRate: 1.02
    },
    hartmann: {
      name: '弗兰克·哈特曼',
      gender: 'male',
      seed: 197417,
      breezeDesign: '务实克制的男性装甲师参谋长声音，语速均匀、汇报清晰。',
      edgeVoice: 'zh-CN-YunyangNeural',
      edgeRate: '-2%',
      edgePitch: '-2Hz',
      browserPitch: 0.90,
      browserRate: 0.98
    },
    sterling: {
      name: '爱德华·斯特林',
      gender: 'male',
      seed: 197418,
      breezeDesign: '圆滑谨慎、略带胆怯的男性财政部副部长声音，语调轻缓。',
      edgeVoice: 'zh-CN-YunxiNeural',
      edgeRate: '-4%',
      edgePitch: '+2Hz',
      browserPitch: 0.98,
      browserRate: 0.96
    },
    valdes: {
      name: '卡门·瓦尔德斯',
      gender: 'female',
      seed: 197419,
      breezeDesign: '热情强势、极具外交锋芒的成熟女性地方第一书记嗓音，语调抑扬有力。',
      edgeVoice: 'zh-CN-XiaoyiNeural',
      edgeRate: '+2%',
      edgePitch: '-4Hz',
      browserPitch: 0.92,
      browserRate: 1.02
    },
    miller: {
      name: '米勒',
      gender: 'male',
      seed: 197420,
      breezeDesign: '朴实沙哑、带着怒气与沧桑的工厂老技工男声，语气直来直去。',
      edgeVoice: 'zh-CN-YunjianNeural',
      edgeRate: '+0%',
      edgePitch: '-6Hz',
      browserPitch: 0.82,
      browserRate: 0.98
    },
    vanderbilt: {
      name: '范德堡',
      gender: 'male',
      seed: 197421,
      breezeDesign: '从容考究、略带矜持的男性金融与外贸顾问嗓音，吐字缓慢优雅。',
      edgeVoice: 'zh-CN-YunyangNeural',
      edgeRate: '-8%',
      edgePitch: '-4Hz',
      browserPitch: 0.86,
      browserRate: 0.92
    },
    kowalski: {
      name: '科瓦尔斯基',
      gender: 'male',
      seed: 197422,
      breezeDesign: '沉稳干练、忠于职守的男性铁路/通信调度员嗓音，节奏紧凑。',
      edgeVoice: 'zh-CN-YunxiNeural',
      edgeRate: '+3%',
      edgePitch: '-6Hz',
      browserPitch: 0.88,
      browserRate: 1.02
    },
    harlan: {
      name: '罗伯特·哈兰',
      gender: 'male',
      seed: 197423,
      breezeDesign: '浑厚爽朗、带有北美中部乡音与实干气息的中年男性地方第一书记嗓音。',
      edgeVoice: 'zh-CN-YunjianNeural',
      edgeRate: '-2%',
      edgePitch: '-6Hz',
      browserPitch: 0.84,
      browserRate: 0.98
    },
    parker: {
      name: '海伦·帕克',
      gender: 'female',
      seed: 197424,
      breezeDesign: '果断敏锐、条理分明的女性边疆港务与海防大员嗓音，语速偏快。',
      edgeVoice: 'zh-CN-XiaoyiNeural',
      edgeRate: '+4%',
      edgePitch: '-2Hz',
      browserPitch: 0.96,
      browserRate: 1.04
    },
    sokolov: {
      name: '维克多·索科洛夫',
      gender: 'male',
      seed: 197425,
      breezeDesign: '严肃冷峻、字字如法条般精准的年长男性最高检察长嗓音，不怒自威。',
      edgeVoice: 'zh-CN-YunyangNeural',
      edgeRate: '-6%',
      edgePitch: '-8Hz',
      browserPitch: 0.80,
      browserRate: 0.94
    },
    brooks: {
      name: '塞缪尔·布鲁克斯',
      gender: 'male',
      seed: 197426,
      breezeDesign: '机敏老练、富有说服力与新闻人节奏感的中年男性总编辑嗓音。',
      edgeVoice: 'zh-CN-YunxiNeural',
      edgeRate: '+2%',
      edgePitch: '-2Hz',
      browserPitch: 0.94,
      browserRate: 1.02
    },
    cross: {
      name: '戴安娜·克罗斯',
      gender: 'female',
      seed: 197427,
      breezeDesign: '优雅克制、滴水不漏的资深女性外交官嗓音，吐字平稳柔和。',
      edgeVoice: 'zh-CN-XiaoxiaoNeural',
      edgeRate: '-4%',
      edgePitch: '-4Hz',
      browserPitch: 0.94,
      browserRate: 0.96
    },
    weber: {
      name: '奥托·韦伯',
      gender: 'male',
      seed: 197428,
      breezeDesign: '苍老低沉、略带沙哑与感怀的老人机要总管嗓音，语速缓慢沉重。',
      edgeVoice: 'zh-CN-YunyangNeural',
      edgeRate: '-10%',
      edgePitch: '-10Hz',
      browserPitch: 0.78,
      browserRate: 0.90
    },

    // 4 类通用配角声线
    aide: {
      name: '机要副手',
      gender: 'male',
      seed: 197431,
      breezeDesign: '年轻恭谨、语速干练的男性机要秘书汇报声。',
      edgeVoice: 'zh-CN-YunxiNeural',
      edgeRate: '+2%',
      edgePitch: '+0Hz',
      browserPitch: 0.95,
      browserRate: 1.02
    },
    guard: {
      name: '警卫军官',
      gender: 'male',
      seed: 197432,
      breezeDesign: '低沉刚硬的男性卫戍军官口令声，简短干脆。',
      edgeVoice: 'zh-CN-YunjianNeural',
      edgeRate: '+4%',
      edgePitch: '-10Hz',
      browserPitch: 0.78,
      browserRate: 1.04
    },
    doctor: {
      name: '保健医生',
      gender: 'male',
      seed: 197433,
      breezeDesign: '沉着温和的中年男性医生或技术专家嗓音，语速放缓。',
      edgeVoice: 'zh-CN-YunyangNeural',
      edgeRate: '-8%',
      edgePitch: '-4Hz',
      browserPitch: 0.86,
      browserRate: 0.92
    },
    worker: {
      name: '基层代表',
      gender: 'male',
      seed: 197434,
      breezeDesign: '质朴洪亮的男性工人代表声音，真诚直接。',
      edgeVoice: 'zh-CN-YunxiaNeural',
      edgeRate: '+2%',
      edgePitch: '-4Hz',
      browserPitch: 0.9,
      browserRate: 1.0
    },
    narrator: {
      name: '中枢旁白',
      gender: 'male',
      seed: 197400,
      breezeDesign: '冷峻克制、纪录片广播员质感的沉稳中文男声，娓娓道来。',
      edgeVoice: 'zh-CN-YunyangNeural',
      edgeRate: '-4%',
      edgePitch: '-6Hz',
      browserPitch: 0.88,
      browserRate: 0.96
    }
  }

  const NAME_TO_ID = {
    '亚历山德拉·格雷戈里': 'gregory', '格雷戈里': 'gregory',
    '露西娅·凯恩': 'kane', '凯恩': 'kane',
    '玛格丽特·霍恩': 'horn', '霍恩': 'horn',
    '维多利亚·兰伯特': 'lambert', '兰伯特': 'lambert',
    '埃琳娜·莫罗': 'moro', '莫罗': 'moro',
    '海因里希·克劳斯': 'klaus', '克劳斯': 'klaus',
    '帕维尔·斯通': 'stone', '斯通': 'stone',
    '罗伯特·哈兰': 'harlan', '哈兰': 'harlan',
    '海伦·帕克': 'parker', '帕克': 'parker',
    '维克多·索科洛夫': 'sokolov', '索科洛夫': 'sokolov',
    '塞缪尔·布鲁克斯': 'brooks', '布鲁克斯': 'brooks',
    '戴安娜·克罗斯': 'cross', '克罗斯': 'cross',
    '奥托·韦伯': 'weber', '韦伯': 'weber'
  }

  function resolve(actorId, actorName = '') {
    const key = String(actorId || '').trim().toLowerCase()
    const name = String(actorName || '').trim()
    // 若使用通用立绘代号但角色名可精确匹配专属声线，优先使用专属声线
    const genericIds = new Set(['aide', 'guard', 'doctor', 'worker', 'archivist', 'commission_aide', 'council_aide', 'courier', 'driver', 'guards_aide', 'interior_aide', 'media_aide', 'nurse', 'operator', 'regional_aide', 'reporter', 'secretariat_aide', 'soldier'])
    const staffVoiceFallback = {
      secretariat_aide: 'aide', council_aide: 'aide', media_aide: 'aide', regional_aide: 'aide', archivist: 'aide', courier: 'aide', operator: 'aide', reporter: 'aide',
      commission_aide: 'guard', interior_aide: 'guard', guards_aide: 'guard', soldier: 'guard', driver: 'worker', nurse: 'doctor'
    }
    if (name && genericIds.has(key)) {
      if (NAME_TO_ID[name]) return { id: NAME_TO_ID[name], ...PROFILES[NAME_TO_ID[name]] }
      for (const [k, v] of Object.entries(PROFILES)) {
        if (!genericIds.has(k) && (name.includes(v.name) || v.name.includes(name))) return { id: k, ...v }
      }
    }
    if (PROFILES[key]) return { id: key, ...PROFILES[key] }
    if (staffVoiceFallback[key] && PROFILES[staffVoiceFallback[key]]) return { id: key, ...PROFILES[staffVoiceFallback[key]] }
    if (NAME_TO_ID[name]) {
      const id = NAME_TO_ID[name]
      return { id, ...PROFILES[id] }
    }
    for (const [k, v] of Object.entries(PROFILES)) {
      if (name && (name.includes(v.name) || v.name.includes(name))) return { id: k, ...v }
    }
    return { id: 'narrator', ...PROFILES.narrator }
  }

  function buildInstruction(profile, mood = '') {
    const base = profile.breezeDesign || PROFILES.narrator.breezeDesign
    const m = String(mood || '').trim()
    if (!m) return base
    return `${base} 当前说话神态与语气：${m}。`
  }

  function cleanSpokenText(raw) {
    return String(raw || '')
      .replace(/^[\s“”「」『』"]+/, '')
      .replace(/[\s“”「」『』"]+$/, '')
      .replace(/（[^）]{1,24}）/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 420)
  }

  return { PROFILES, resolve, buildInstruction, cleanSpokenText }
})
