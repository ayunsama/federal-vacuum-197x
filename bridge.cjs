const card = require('./data/card.json').data
const preset = require('./data/preset.json')
module.exports = require('./public/engine/bridge.js').create(card, preset)
