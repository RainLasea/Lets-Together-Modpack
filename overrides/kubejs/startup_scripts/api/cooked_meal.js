(() => {
  if (!Platform.isLoaded('farmersdelight')) return
  let FoodProperties = Java.loadClass('net.minecraft.world.food.FoodProperties')
  let Quality = Platform.isLoaded('quality_food') ? Java.loadClass('de.cadentem.quality_food.util.QualityUtils') : null
  let Components = Quality ? Java.loadClass('de.cadentem.quality_food.registry.QFComponents') : null

  // 最低配料沿用基础曲线。加料时同步抬高收益和上限，防止满锅时被固定上限压平。
  let cookingBonus = {
    nutritionRate: 0.30, saturationRate: 0.35,
    extraSlot: 0.5, extraFoodRate: 0.5, maxExtraSlot: 2.5,
    nutritionCap: 6, saturationCap: 8, reductionPerGrade: 0.05
  }

  function bonus(value, cap) {
    return cap * (1 - Math.exp(-value / cap))
  }

  /**
   * 实际烹饪和配方预览都传入原始产物，返回加成后的副本。
   * inputs 每格取一份，required 是配方要求的最低格数。
   */
  global.letstogetherCookedMeal = (output, inputs, required, registries) => {
    let result = output.copy()
    let base = result.get('minecraft:food')
    if (base === null || !inputs.length) return result

    // 一格只取顶层一份。读取原始组件，避免把 Quality Food 的倍率在原料和成品上各算一次。
    let nutrition = 0, saturation = 0, quality = 0
    for (let i = 0; i < inputs.length; i++) {
      let stack = inputs[i]
      let food = stack.get('minecraft:food')
      if (food !== null) {
        nutrition += food.nutrition()
        saturation += food.saturation()
      }
      if (Quality) quality += Math.max(0, Quality.getQuality(stack).level())
    }

    let grade = Math.min(3, Math.ceil(quality / inputs.length))
    let cfg = cookingBonus
    // 按整锅每格的平均食物属性计价，调换格子不影响成品，低营养填料收益较低。
    let extraSlots = inputs.length - required
    let averageFood = (nutrition + saturation) / inputs.length
    let extra = extraSlots * Math.min(cfg.maxExtraSlot, cfg.extraSlot + averageFood * cfg.extraFoodRate)
    // 饺子等一锅多份的料理均摊加成。品质越高，额外收益略减，保留模组本身的品质倍率。
    let scale = (1 - grade * cfg.reductionPerGrade) / result.getCount()
    let hungerGain = bonus((nutrition * cfg.nutritionRate + extra) * scale, cfg.nutritionCap + extra)
    let saturationGain = bonus((saturation * cfg.saturationRate + extra) * scale, cfg.saturationCap + extra)
    let hunger = base.nutrition() + Math.round(hungerGain)
    let fullness = base.saturation() + Math.round(saturationGain * 10) / 10
    if (hunger !== base.nutrition() || fullness !== base.saturation()) {
      result.set('minecraft:food', new FoodProperties(hunger, fullness, base.canAlwaysEat(),
        base.eatSeconds(), base.usingConvertsTo(), base.effects()))
    }
    if (grade > 0) {
      let key = Components.key(ID.mc('quality_food:' + ['iron', 'gold', 'diamond'][grade - 1]))
      let type = registries.registryOrThrow(Components.QUALITY_TYPE_REGISTRY).getHolderOrThrow(key)
      Quality['applyQuality(net.minecraft.world.item.ItemStack,net.minecraft.core.Holder)'](result, type)
    }
    return result
  }
})()
