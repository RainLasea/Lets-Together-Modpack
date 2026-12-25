// priority: 51

/**
 * 脚本加载时调用 register(dish) 登记菜谱，再按匹配顺序返回规则。
 * 配方书和实际选菜共用这些规则，食材标签在生成数据时写入。
 */
let letstogetherDefinePotRules = register => {
  let rules = []
  let tags = new Map()
  // 指定物品和任选组也生成可扩展的食材标签，选菜、配方书和 JEI/EMI 共用同一份定义。
  function requiredTag(id, selector, index) {
    if (typeof selector === 'string' && selector.startsWith('#')) return selector
    let group = Array.isArray(selector)
    let path = group ? 'choice/' + id.split('/').pop() + '_' + (index + 1) : selector.replace(':', '/')
    let tag = 'letstogether:cooking/' + path
    tags.set(tag, group ? selector : [selector])
    return '#' + tag
  }

  ServerEvents.generateData('after_mods', event => {
    tags.forEach((values, tag) => event.json(ID.mc(tag).withPrefix('tags/item/'), { values: values }))
  })

  function dish(id, need, options) {
    let rule = Object.assign({ id: id, extra: [], ban: [], ratio: [], limit: [], priority: 0 }, options || {})
    if (need.length < 1 || need.length > 6 || rules.some(old => old.id === id)) {
      throw new Error('无效或重复的锅配方 ' + id)
    }
    rule.need = need.map((selector, i) => requiredTag(id, selector, i))
    rule.order = rules.length
    rules.push(rule)
  }

  register(dish)
  return rules.sort((a, b) => b.priority - a.priority || b.need.length - a.need.length || a.order - b.order)
}
