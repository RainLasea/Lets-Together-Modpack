(() => {
  let DietSol = Java.loadClass('vice.sol_valheim.SOLValheim')
  let FoodHealthEvent = Java.loadClass('vice.sol_valheim.neoforge.event.FoodHealthEvent')
  let dietCategories = ['excluded', 'mixed', 'meat', 'staple', 'vegetable', 'fruit', 'egg', 'dairy']
  let dietAttribute = 'minecraft:generic.max_health'
  let legacyDietModifier = ID.mc('letstogether:unbalanced_diet')

  // 在 SOL 应用基础生命和总上限前扣除偏食惩罚，当前血量的比例调整与同步由 SOL 处理。
  NativeEvents.onEvent(FoodHealthEvent, event => {
    let player = event.entity
    // 先清掉旧版存档中的惩罚属性，避免首次读取玩家数据时重复扣除、截断已保存的血量。
    let attribute = player.getAttribute(dietAttribute)
    if (attribute.getModifier(legacyDietModifier) !== null) {
      player.removeAttribute(dietAttribute, legacyDietModifier)
    }
    if (!player.isAlive() || player.isCreative() || player.isSpectator()) return

    let stomach = event.foodData
    let groups = new Map()
    let total = 0
    stomach.ItemEntries.forEach(entry => {
      if (entry.ticksLeft <= 0) return
      let config = entry.getConfig()
      if (config === null) return
      let stack = entry.stack
      if (stack.getUseAnimation().name() === 'DRINK') return
      let category = dietCategories.find(name => stack.hasTag('letstogether:diet/' + name)) || 'other'
      let health = config.getHearts()
      total += health
      if (category === 'mixed') return
      let group = groups.get(category) || { total: 0, largest: 0 }
      group.total += health
      group.largest = Math.max(group.largest, health)
      groups.set(category, group)
    })

    let penalty = 0
    for (let group of groups.values()) {
      penalty += (group.total - group.largest) * (group.total / total) * 0.75
    }

    if (stomach.DrinkSlot !== null && stomach.DrinkSlot.getConfig() !== null) {
      penalty *= 1 + DietSol.Config.common.drinkSlotFoodEffectivenessBonus
    }
    event.setFoodHealth(Math.floor(event.foodHealth - penalty))
  })
})()
