(() => {
  let LivingDeathEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent')
  let LivingDropsEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDropsEvent')
  let LivingExperienceDropEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingExperienceDropEvent')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')

  let totem = 'the_beyond:totem_of_respite'
  let xpMarker = 'lets_together_respite_xp'
  let dropsMarker = 'lets_together_respite_drops'
  let savedDrops = new Map()

  NativeEvents.onEvent(LivingDeathEvent, event => {
    let player = event.entity
    if (!player.isServerPlayer()) return

    let data = player.persistentData
    data.remove(xpMarker)
    data.remove(dropsMarker)
    savedDrops.delete(String(player.uuid))
    if (player.mainHandItem.id === totem || player.offHandItem.id === totem) {
      data.putBoolean(xpMarker, true)
      data.putBoolean(dropsMarker, true)
    }
  })

  // 其他模组处理死亡掉落期间暂时隐藏原有掉落和经验。
  NativeEvents.onEvent(EventPriority.HIGHEST, LivingExperienceDropEvent, event => {
    let player = event.entity
    if (player.isServerPlayer() && player.persistentData.getBoolean(xpMarker)) {
      event.setDroppedExperience(0)
    }
  })

  NativeEvents.onEvent(EventPriority.HIGHEST, LivingDropsEvent, event => {
    let player = event.entity
    if (!player.isServerPlayer() || !player.persistentData.getBoolean(dropsMarker)) return

    let drops = event.getDrops()
    let originals = []
    drops.forEach(drop => originals.push(drop))
    savedDrops.set(String(player.uuid), originals)
    drops.clear()
  })

  NativeEvents.onEvent(EventPriority.LOWEST, LivingExperienceDropEvent, event => {
    let player = event.entity
    if (!player.isServerPlayer() || !player.persistentData.getBoolean(xpMarker)) return

    event.setDroppedExperience(event.getOriginalExperience())
    player.persistentData.remove(xpMarker)
  })

  NativeEvents.onEvent(EventPriority.LOWEST, LivingDropsEvent, event => {
    let player = event.entity
    if (!player.isServerPlayer() || !player.persistentData.getBoolean(dropsMarker)) return

    let key = String(player.uuid)
    let originals = savedDrops.get(key)
    if (originals !== undefined) {
      let drops = event.getDrops()
      originals.forEach(drop => drops.add(drop))
      savedDrops.delete(key)
    }
    player.persistentData.remove(dropsMarker)
  })
})()
