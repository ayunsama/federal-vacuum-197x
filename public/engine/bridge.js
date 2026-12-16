(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.FedBridge = factory()
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Accept plain speaker lines only for known names, unique surnames and staff roles.
  function plainSpeech(line, actors) {
    const m = String(line).replace(/\*\*/g, '').trim().match(/^(?:【([^】]+)】|([^：:\n]{1,32}?))\s*[：:]\s*(?:（([^）\n]+)）)?(.+)$/)
    if (!m) return
    const name = (m[1] || m[2]).trim()
    const exact = actors.find(a => (a.姓名 || a.name) === name || (Array.isArray(a.别名) && a.别名.includes(name)))
    const matches = actors.filter(a => String(a.姓名 || a.name).split('·').pop() === name)
    const actor = exact || (matches.length === 1 && matches[0])
    if (!actor && !/^(?:秘书|副官|副手|警卫|医生|护士|接线员|工人代表|记者|司机)$/.test(name)) return
    const id = actor?.id || ({警卫:'guard',医生:'doctor',护士:'doctor',工人代表:'worker'})[name] || 'aide'
    return { type:'speech', name, id, mood:m[3] || '', text:m[4].trim() }
  }

  function create(card, preset) {
    const rules = [...card.extensions.regex_scripts, ...preset.extensions.regex_scripts].map(r => {
      const end = r.findRegex.lastIndexOf('/')
      return new RegExp(r.findRegex.slice(1, end), r.findRegex.slice(end + 1))
    })
    const clean = s => String(s ?? '').replace(/<[^>]*>/g, '').replace(/\*\*/g, '').trim()

    function expand(text, vars, rand) {
      return text.replace(/\{\{setvar::([^{}:]+)::([\s\S]*?)\}\}|\{\{getvar::([^{}]+)\}\}|\{\{trim\}\}|\{\{roll (1d20|2d6)\}\}/g, (_, key, value, get, roll) => {
        if (key) { vars[key] = value; return '' }
        if (get) return vars[get] || ''
        if (roll) return String(roll === '1d20' ? rand(20) + 1 : rand(6) + rand(6) + 2)
        return ''
      })
    }

    function styles(c, rand) {
      const vars = Object.create(null)
      const ids = ['fed-output-params', 'fed-identity', 'fed-tone-' + c.tone, 'fed-style-' + c.style, 'fed-pov-' + c.pov, 'fed-diff-' + c.difficulty, 'fed-firewall', 'fed-anti-cliche', 'fed-control-relay', 'fed-ensemble', 'fed-end-npc']
      for (const p of preset.prompts) if (ids.includes(p.identifier)) expand(p.content, vars, rand)
      return ['身份', '语言', '语境防火墙', '叙事基调', '文风', '视角', '难度', '防八股', '群像风格', '抢话', '尾部'].map(k => expand('{{getvar::' + k + '}}', vars, rand)).filter(Boolean)
    }

    function parse(raw, scenes, actors) {
      let s = String(raw).replace(/\r/g, '').replace(/\x00/g, '').replace(rules[23], '').replace(rules[0], '').replace(rules[1], '').replace(rules[2], '').replace(rules[5], '').replace(rules[25], '').replace(/<(思维链|UpdateVariable|think|thinking)>[\s\S]*?(?:<\/\1>|$)/gi, '').replace(/<character_creator[^>]*>/gi, '')
      const out = { blocks: [], dispatch: [], options: [], receipts: [] }, tokens = []
      const token = b => '\n\0' + (tokens.push(b) - 1) + '\0\n'
      s = s.replace(rules[20], (_, body) => { out.options = clean(body).split(/\n+/).map(t => t.replace(/^\s*(?:[-•]|\d+[.、)）])\s*/, '').trim()).filter(Boolean).slice(0, 8); return '' })
        .replace(rules[28], (_, body) => { out.dispatch.push(...clean(body).split('\n').filter(Boolean).slice(0, 2)); return '' })
        .replace(rules[21], (_, type, body) => { out.receipts.push(clean(body)); return '' })
        .replace(rules[22], (_, type, body) => token({ type: 'person', label: type, text: clean(body) }))
        .replace(/<scene\b([^>]*)>([\s\S]*?)<\/scene>/gi, (_, attrs, body) => {
          for (const [, k, v] of attrs.matchAll(/(location|mood|time|cg)="([^"]*)"/g)) if (k !== 'cg' || scenes.includes(v)) out[k] = v
          return token({ type: 'lead', text: clean(body) })
        })
        .replace(/<cg\|(\w+)(?:\|([^<>]*?))?\/?>|<cg\s+key="(\w+)"(?:\s+caption="([^"]*)")?\s*\/?>/gi, (_, a, b, c, d) => scenes.includes(a || c) ? token({ type: 'cg', id: a || c, text: b || d || '' }) : '')
        .replace(/<\/?content\b[^>]*>/gi, '')
      const EXTRA_IDS = ['aide', 'guard', 'doctor']
      const PRESIDIUM_IDS = new Set(['gregory', 'kane', 'horn', 'lambert', 'moro', 'klaus', 'stone'])
      function inferExtraId(name, rawId) {
        const s = String(rawId || '') + ' ' + String(name || '')
        if (/guard|officer|soldier|上尉|少校|上校|中尉|军官|警卫|内卫|哨兵|连长|团长|营长|宪兵|警察|保安|特种/i.test(s)) return 'guard'
        if (/doctor|medic|tech|医生|大夫|主治|保健|护士|工程师|技术|总机|接线|电报员|专家/i.test(s)) return 'doctor'
        if (/worker|union|press|journalist|工人|工会|记者|编辑|主编|代表|矿工|船厂|厂长|司炉|市民/i.test(s)) return 'miller'
        return 'aide'
      }
      function speech(name, id, mood, text) {
        const cleanId = String(id || '').trim().toLowerCase()
        const cleanName = String(name || '').trim()
        const p = actors.find(a => a.id === cleanId)
          || actors.find(a => (a.姓名 || a.name) === cleanName || a.别名?.includes(cleanName))
          || actors.find(a => {
            const full = String(a.姓名 || a.name || '')
            const short = full.split('·').at(-1)
            return short && short.length >= 2 && cleanName.includes(short)
          })
        const resolvedId = p?.id || (EXTRA_IDS.includes(cleanId) ? cleanId : inferExtraId(cleanName, cleanId))
        const tier = PRESIDIUM_IDS.has(resolvedId) ? 'presidium' : p ? 'npc' : 'aide'
        return token({ type: 'speech', name: cleanName, id: resolvedId, tier, mood: clean(mood), text: clean(text) })
      }
      for (let i = 8; i <= 12; i++) s = s.replace(rules[i], (_, name, id, mood, text) => speech(name, id, mood, text))
      s = s.replace(/\{([^{}\n|]{1,30})\}\s*[：:]\s*\{([^{}\n]+)\}：/g, '{$2}：')
        .replace(/\{([^{}\n|]{1,30})\}[ \t]*[：:][ \t]*(?:（([^）\n]{1,32})）)?([^\n\x00]+)/g, (_, name, mood, text) => speech(name, '', mood, text))
      for (let line of s.split('\n')) {
        const match = line.trim().match(/^\0(\d+)\0$/)
        if (match) { out.blocks.push(tokens[+match[1]]); continue }
        const text = clean(line.replace(/^\s*>\s*/, ''))
        if (text) out.blocks.push((!/^\s*>/.test(line) && plainSpeech(text, actors)) || { type: /^\s*>/.test(line) ? 'bio' : 'text', text })
      }
      out.body = out.blocks.map(b => (b.name ? '{' + b.name + '}：' : '') + b.text).join('\n\n')
      return out
    }

    return { parse, styles, expand }
  }
  return { create, plainSpeech }
})
