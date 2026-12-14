(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.FedAtlas = factory()
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Alternate-history administrative boundaries, shared by the map and lore.
  const regions = [
    ['北方', '五大湖共和国', '匹兹堡', 10, 5300, 'PA OH MI WI NY NJ CT MA RI VT NH ME WV MD DE', '市区的钢厂轮班表和工会的点名册比报纸传得快。底特律的汽车工人要保住夜班，布法罗的粮商却想让铁路先运面粉。斯通必须在两边之间作出选择。', '煤钢、汽车与东北港口'],
    ['南方', '墨西哥湾共和国', '新奥尔良', 6, 5300, 'TX LA MS AL FL GA SC NC VA TN KY AR', '密西西比河的驳船把中部的粮食送进港口。1971年面包骚动以后，瓦尔德斯每周五亲自审阅粮价，绝不肯让华盛顿先拿走全部库存。', '粮运、棉花与海湾贸易'],
    ['中部', '大平原共和国', '堪萨斯城', 6, 4000, 'KS MO NE OK IA SD ND MN IL IN', '堪萨斯城指密苏里河畔的双城都市区，议会设在东岸。小麦收购价、芝加哥的货车周转和铁路工人的加班费，决定六张摇摆票的去向。', '谷物、铁路与农机'],
    ['西部', '太平洋共和国', '萨克拉门托', 4, 3400, 'CA OR WA AZ NV NM CO UT ID MT WY HI AK', '加州的果农、西雅图的船厂与安克雷奇的运输合作社共用四张地方票。地方要求削减长途运费，给远离本土的阿拉斯加和夏威夷保留补贴。', '太平洋航运、果业与航空'],
    ['首都', '哥伦比亚直辖特区', '华盛顿', 0, 120, 'DC', '波托马克河畔，联邦大厦的打字室与报社轮班到天亮。特区没有单列地方票，驻京各机关分别归入党务、政务与其他代表团。', '联邦机关与新闻出版']
  ].map(([zone, name, city, seats, pop, states, note, trade]) => ({ zone, name, city, seats, pop, states, note, trade }))

  const dict = {
    '寒海': '白令海', '波托马克河六座大桥': '首都六座编号桥', '黎明河六座大桥': '首都六座编号桥',
    '南方粮仓与滨海加盟共和国': '墨西哥湾共和国', '南方白港加盟共和国': '墨西哥湾共和国', '南方白港第一书记': '墨西哥湾共和国第一书记',
    '北方钢铁加盟共和国': '五大湖共和国', '北方钢铁共和国': '五大湖共和国', '南方粮仓共和国': '墨西哥湾共和国',
    '西部边防加盟共和国': '太平洋共和国', '中部枢纽加盟共和国': '大平原共和国', '西部边防共和国': '太平洋共和国',
    '北方钢铁': '五大湖', '南方粮仓': '墨西哥湾', '西部边防': '太平洋', '中部枢纽': '大平原',
    '白港不冻港': '新奥尔良港', '南方白港': '新奥尔良', '白港': '新奥尔良',
    '铁岭城': '匹兹堡', '铁岭': '匹兹堡', '中原城': '堪萨斯城', '哨岭雷达阵地': '白令海雷达哨站', '哨岭': '萨克拉门托',
    '黎明城': '华盛顿', '黎明河': '波托马克河', '同心圆要塞都市': '波托马克河畔的联邦首都', '同心圆要塞': '首都', '同心圆': '城区',
    '寒海海峡': '白令海峡', '寒海对岸': '白令海峡对岸', '寒海战备度': '白令海峡战备度',
    '诺夫斯克': '新西伯利亚', '赫利俄斯自由港': '拿骚自由港', '赫利俄斯': '拿骚', '瓦尔登造船厂': '格但斯克造船厂',
    '四大加盟共和国第一书记乘专列连夜进京': '四大加盟共和国第一书记分乘夜车与民航班机赶赴华盛顿',
    '集结三百万大军越过寒海冻原进犯新大陆': '与旧联邦流亡当局结盟，北美内战余波演变为跨大西洋战争',
    '与联邦西部边防共和国隔不足40公里宽的「寒海海峡」及漫长北方冻原陆界相望，冬季海峡封冻期装甲与特种部队可直接履冰渗透': '与联邦的阿拉斯加隔白令海峡相望，两国无共同陆地边界，渔业争端和海运中断时常登上头版',
    '1933年寒冬': '1933年十月', '起义军借大雪封锁黎明河六座大桥': '罢工潮从河岸工厂蔓延到整个首都',
    '旧总统携黄金乘破冰船逃往旧大陆': '旧总统流亡欧洲', '盘踞新大陆': '以北美原美国疆域为核心',
    '位于南方公海咽喉的独立商业城邦': '位于巴哈马群岛的自治商港', '瓦尔登人民共和国」（人口': '瓦尔登人民共和国」（以格但斯克为主要商港，人口'
  }
  const re = new RegExp(Object.keys(dict).sort((a, b) => b.length - a.length).join('|'), 'g')
  const rename = s => s.replace(re, k => dict[k])

  function adapt(x, protect = '') {
    if (typeof x === 'string') return protect ? x.split(protect).map(rename).join(protect) : rename(x)
    if (Array.isArray(x)) return x.map(y => adapt(y, protect))
    if (!x || typeof x !== 'object') return x
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k === protect ? k : rename(k), adapt(v, protect)]))
  }

  const intro = '架空历史，1974年。新大陆社会主义联邦在旧美国领土上建立。华盛顿是首都，纽约、洛杉矶等城市照用本名。旧州名保留在邮政、棒球和口语里，四个加盟共和国取代了州一级政府。政党、人物、事件、官邸与机关均属虚构，不对应现实地址。'
  const gazette = intro + '\n全国人口约1.8亿。120席中央全会中，地方共26席，按10、6、6、4分配；其余94席属于四个中央代表团。四个地方代表团独立计票，地方工业诸侯的总体倾向为席位加权平均。\n\n' +
    regions.map(r => '【' + r.name + ' · ' + r.city + '】\n' + r.zone + ' / ' + r.pop + '万人 / ' + r.seats + '席\n' + r.note).join('\n\n') +
    '\n\n【首都生活】\n星期一的早高峰，通勤客从马里兰和弗吉尼亚赶进特区。车站报摊正在卖《真理灯塔报》的清晨版，柜台下还压着昨日没卖完的棒球专刊。十月重工是1933年工人起义后改名的老厂。一号官邸、灰楼、红星广场等沿用联邦自己的称呼。三号桥等编号只存在于游戏中。'

  function install(card, preset) {
    const list = card.character_book.entries
    for (const e of list) Object.assign(e, adapt(e))
    const geo = list.find(e => e.id === 19)
    geo.content = gazette
    geo.keys.push(...regions.flatMap(r => [r.city, r.name]), '美国', '纽约', '芝加哥', '波托马克河', '匹兹堡', '加州', '西雅图')
    list.find(e => e.id === 2).content += '\n' + intro + '\n' + regions.map(r => r.name + '（' + r.city + '）').join('、')
    preset.prompts = adapt(preset.prompts)
  }

  function restore(g) {
    const custom = g.sd.替位原名 ? g.sd.主角.姓名 : null
    const pairs = [['艾琳·格雷戈里', '亚历山德拉·格雷戈里'], ['露西·凯恩', '露西娅·凯恩'], ['海伦·莫罗', '埃琳娜·莫罗'], ['亨利·克劳斯', '海因里希·克劳斯'], ['保罗·斯通', '帕维尔·斯通'], ['查尔斯·维尔纳', '卡尔·维尔纳'], ['安东尼·韦伯', '安东·韦伯']]
    function convert(s) {
      for (const [old, name] of pairs) if (old !== custom) s = s.replaceAll(old, name)
      return s
    }
    function walk(x) {
      if (typeof x === 'string') return convert(x)
      if (Array.isArray(x)) return x.map(walk)
      if (!x || typeof x !== 'object') return x
      return Object.fromEntries(Object.entries(x).map(([k, v]) => [convert(k), walk(v)]))
    }
    const updated = walk(g)
    for (const p of [updated.sd.主角, ...Object.values(updated.sd.主席团成员)]) {
      const match = pairs.find(([old, name]) => p.姓名 === name && name !== custom)
      if (match && p.别名) p.别名 = p.别名.map(a => a === match[0].split('·')[0] ? match[1].split('·')[0] : a)
    }
    return updated
  }

  return { restore, regions, intro, adapt, install, rename }
})
