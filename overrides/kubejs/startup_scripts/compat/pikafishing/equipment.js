(() => {
  if (!Platform.isLoaded('pikafishing')) return

  let hasRod = Platform.isLoaded('handson_fishing')
  let hasGuide = Platform.isLoaded('fieldguide')
  StartupEvents.modifyCreativeTab('pikafishing:pika_fishing', event => {
    if (hasRod) {
      event.remove(/^pikafishing:.*_fishing_rod$/)
      event.setIcon(Item.of('pikafishing:koi'))
    }
    if (hasGuide) event.remove('pikafishing:fishing_guide')
  })

  // 旧存档和指令取得的物品也走同一套交互，不替换玩家已有的物品。
  let RightClickItem = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$RightClickItem')
  let InteractionResult = Java.loadClass('net.minecraft.world.InteractionResult')
  NativeEvents.onEvent(RightClickItem, event => {
    let id = String(event.getItemStack().getId())
    if (!id.startsWith('pikafishing:')) return
    if (hasGuide && id === 'pikafishing:fishing_guide') {
      if (event.getSide().isClient()) {
        let FieldGuideClient = Java.loadClass('com.evandev.fieldguide.client.FieldGuideClient')
        if (FieldGuideClient.canOpenGuide()) FieldGuideClient.openGuide()
      }
      event.setCancellationResult(InteractionResult.SUCCESS)
    } else if (hasRod && id.endsWith('_fishing_rod')) {
      event.setCancellationResult(InteractionResult.FAIL)
    } else return
    event.setCanceled(true)
  })
})()
