// SOL 的生命加成取自食物本身的饥饿恢复值和饱和度。
StartupEvents.postInit(() => {
  let SolValheim = Java.loadClass('vice.sol_valheim.SOLValheim')
  let SolModConfig = Java.loadClass('vice.sol_valheim.ModConfig')
  let SolFoodConfig = Java.loadClass('vice.sol_valheim.ModConfig$Common$FoodConfig')
  let AutoConfig = Java.loadClass('me.shedaniel.autoconfig.AutoConfig')
  let UseAnim = Java.loadClass('net.minecraft.world.item.UseAnim')
  let EffectCategory = Java.loadClass('net.minecraft.world.effect.MobEffectCategory')
  let InteractionResult = Java.loadClass('net.minecraft.world.InteractionResult')
  let items = Registry.of('minecraft:item')

  function applyFoodCurve(config) {
    let count = 0

    items.forEach(item => {
      let stack = item.getDefaultInstance()
      let food = stack.get('minecraft:food')
      let id = stack.id
      let drink = stack.getUseAnimation() === UseAnim.DRINK
      if (food === null && !drink && id !== 'minecraft:cake') return

      let nutrition
      let saturation
      let harmful = false

      if (food !== null) {
        nutrition = food.nutrition()
        saturation = food.saturation()
        food.effects().forEach(effect => {
          if (effect.effect().getEffect().value().getCategory() === EffectCategory.HARMFUL) {
            harmful = true
          }
        })
      } else {
        // 没有 food 组件的饮品和蛋糕，采用 SOL 1.4.0 自己生成默认配置时的食物属性。
        nutrition = id === 'minecraft:cake' ? 10 : id.includes('milk') ? 6 : id.includes('potion') ? 4 : 2
        let modifier = id === 'minecraft:cake' ? 0.7 : id.includes('milk') ? 1 : id.includes('potion') ? 0.75 : 0.5
        saturation = 2 * nutrition * modifier
      }

      // 饱和度上限与 Quark 一致。二次曲线压低普通食物，给高营养、高饱和度料理留出空间。
      // score = (饥饿恢复值 + min(饱和度, 20)) / 34；每份提供 2～12 点生命值。
      let score = Math.max(0, Math.min(1, (nutrition + Math.min(20, saturation)) / 34))
      let health = Math.max(2, Math.round((2 + 10 * score * score) * (harmful ? 0.5 : 1)))
      let entry = config.common.foodConfigs.get(id)
      if (entry === null) {
        entry = new SolFoodConfig()
        entry.nutrition = nutrition
        entry.saturationModifier = nutrition > 0 ? saturation / (2 * nutrition) : 0
        config.common.foodConfigs.put(id, entry)
      }

      // SOL 共用 nutrition 计算生命、持续时间和回血；补偿后两项，避免调血量时一并改变它们。
      // 乘积保持不变，配置重载或 SOL 保存后再次启动也不会重复缩放。
      let ratio = entry.nutrition / health
      entry.saturationModifier *= ratio
      entry.healthRegenModifier *= ratio
      entry.nutrition = health
      count++
    })

    console.info('[SOL food curve] Balanced ' + count + ' foods and drinks; total cap: ' + config.common.maxHealth + ' hearts.')
  }

  applyFoodCurve(SolValheim.Config)

  // /reload 和 /sol_valheim reload 会重新从磁盘读配置，在 SOL 同步给客户端前重新应用曲线。
  AutoConfig.getConfigHolder(SolModConfig).registerLoadListener((holder, config) => {
    applyFoodCurve(config)
    return InteractionResult.PASS
  })
})
