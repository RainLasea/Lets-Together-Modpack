(() => {
  if (!Platform.isLoaded('fieldguide')) return
  let mapper = Platform.isLoaded('pikafishing')
    ? Java.loadClass('net.bittercat.pikafishing.fishing.LivingCatchMapper') : null
  let registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')

  /** 仅在加载 Field Guide 时可用。优先返回对应生物，找不到时返回物品，无变种时 variant 为 null。 */
  global.letstogetherFishEntry = stack => {
    let id = String(stack.getId())
    let caught = mapper && mapper.resolve(stack)
    let target = caught ? caught.entityType() : null
    if (!mapper && registries.ENTITY_TYPE.containsKey(ID.mc(id))) target = registries.ENTITY_TYPE.get(ID.mc(id))
    let variant = null
    // Field Guide 的美西螈变种 ID 正好是 Pikafishing 物品名里的颜色。
    if (target && id.startsWith('pikafishing:') && id.endsWith('_axolotl')) {
      variant = id.slice('pikafishing:'.length, -'_axolotl'.length)
    }
    return { target: target || stack.getItem(), variant }
  }
})()
