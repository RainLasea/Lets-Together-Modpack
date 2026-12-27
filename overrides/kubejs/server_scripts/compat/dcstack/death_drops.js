(() => {
  if (!Platform.isLoaded('dcstack') || !Platform.isLoaded('death_keeper')) return

  let stackApi = Java.loadClass('tfh.dcstack.api.DCStackHelper').INSTANCE
  let LivingDropsEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDropsEvent')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')

  // dcstack.json 需用 KEEP_ALL。SPLIT 调用玩家丢物接口，会清空 NeoForge 正在收集的死亡掉落。
  // 等 Curios 和休憩图腾处理完，再按原有属性拆堆，避免 Death Keeper 随机拆分时改变子物品数量。
  NativeEvents.onEvent(EventPriority.HIGH, LivingDropsEvent, event => {
    if (!event.entity.isServerPlayer()) return

    let drops = event.getDrops()
    let expanded = []
    let changed = false
    drops.forEach(drop => {
      let parts = stackApi.getSubItems(drop.getItem())
      if (parts.isEmpty()) {
        expanded.push(drop)
        return
      }
      changed = true
      parts.forEach(part => {
        let item = drop.copy()
        item.setItem(part)
        expanded.push(item)
      })
    })

    if (!changed) return
    drops.clear()
    expanded.forEach(drop => drops.add(drop))
  })
})()
