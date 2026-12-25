(() => {
  if (!Platform.isLoaded('fieldguide')) return
  let pika = Platform.isLoaded('pikafishing')
  let handsOn = Platform.isLoaded('handson_fishing')
  if (!pika && !handsOn) return

  let EntryResolver = Java.loadClass('com.evandev.fieldguide.entry.EntryResolver')
  let Trigger = Java.loadClass('com.evandev.fieldguide.api.EntryUnlockData$UnlockTrigger')
  let Config = Java.loadClass('com.evandev.fieldguide.config.ServerConfig')
  let AquaticGuide = pika ? Java.loadClass('net.bittercat.pikafishing.fishing.guide.AquaticGuideData') : null
  let Angler = handsOn ? Java.loadClass('com.pockyl.handson_fishing.angler.AnglerProgress') : null
  let FishGuide = handsOn ? Java.loadClass('com.pockyl.handson_fishing.angler.FishGuide') : null
  let fishes = ID.mc('minecraft:fishes')
  let sessions = new Map()
  let imported = 'letstogether_fish_imported'

  function discover(player, progress, stack, legacy) {
    if (!progress || stack.isEmpty() || Config.getLocal().disableObtainUnlocks) return false
    let fish = global.letstogetherFishEntry(stack)
    let manager = FieldGuide.getManager()
    let entry = manager.findCanonicalEntryId(EntryResolver.getEntryId(fish.target))
    if (!entry || manager.isKillToUnlock(entry)) return false
    if (progress['isUnlocked(net.minecraft.resources.ResourceLocation,java.lang.String)'](entry, fish.variant)) return false

    // 鱼获可作为实体的观察样本。只有获得或扫描规则能触发，保留前置条件和击杀、食用限制。
    let triggers = manager.getUnlockData(entry).triggers()
    let trigger = triggers.contains(Trigger.OBTAIN) ? Trigger.OBTAIN : Trigger.SCAN
    if (!triggers.isEmpty() && !triggers.contains(trigger)) return false
    if (legacy) {
      if (!progress.canUnlock(entry)) return false
      progress.unlock(player, entry, fish.variant, false)
    } else progress.tryUnlock(player, entry, fish.variant, trigger)
    return true
  }

  PlayerEvents.inventoryChanged(event => {
    let stack = event.getItem()
    if (stack.isEmpty() || (!stack.hasTag(fishes) && !(FishGuide && FishGuide.listed(stack.getItem())))) return
    let player = event.getPlayer()
    discover(player, FieldGuide.getProgress(player), stack, false)
  })

  // 直接放入渔具、背包已满或由进度解锁时，渔获不一定经过玩家物品栏。
  // 只比较两边的新增记录，图鉴撤销过的条目不会被旧记录反复解锁。
  PlayerEvents.tick(event => {
    let player = event.player
    if (player.tickCount % 20 !== 0) return
    let progress = FieldGuide.getProgress(player)
    if (!progress) return
    let id = String(player.uuid)
    let previous = sessions.get(id)
    let angler = Angler && Angler.of(player)
    let catches = angler ? angler.catches() : 0
    let unlocked = AquaticGuide && AquaticGuide.getUnlocked(player)
    if (!previous) {
      if (!player.persistentData.getBoolean(imported)) {
        let changed = false
        if (angler) {
          for (let item of angler.caughtKinds()) {
            if (discover(player, progress, item.getDefaultInstance(), true)) changed = true
          }
        }
        if (unlocked) {
          for (let key of unlocked) {
            if (discover(player, progress, Item.of(String(key)), true)) changed = true
          }
        }
        // 旧存档一次性静默同步，避免逐条补发经验和发现弹窗。
        if (changed) progress.markForFullSync()
        player.persistentData.putBoolean(imported, true)
      }
    } else {
      if (angler && catches > previous.catches && angler.last()) {
        discover(player, progress, Item.of(String(angler.last())), false)
      }
      if (unlocked) {
        for (let key of unlocked) {
          if (!previous.unlocked.contains(key)) discover(player, progress, Item.of(String(key)), false)
        }
      }
    }
    sessions.set(id, { catches, unlocked })
  })
  PlayerEvents.loggedOut(event => sessions.delete(String(event.player.uuid)))
})()
