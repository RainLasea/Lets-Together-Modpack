(() => {
  if (!Platform.isLoaded('quality_food') || !Platform.isLoaded('handson_fishing')) return

  let ItemTooltipEvent = Java.loadClass('net.neoforged.neoforge.event.entity.player.ItemTooltipEvent')
  let QualityUtils = Java.loadClass('de.cadentem.quality_food.util.QualityUtils')
  let Catches = Java.loadClass('com.pockyl.handson_fishing.angler.Catches')
  let AnglerJournal = Java.loadClass('com.pockyl.handson_fishing.client.journal.AnglerJournal')

  // Quality Food 直接绘制角标，只替换这三个 GUI 图标。
  ClientEvents.generateAssets('last', event => {
    let blank = event.loadTexture(ID.mc('letstogether:gui/books/transparent'))
    for (let tier of ['iron', 'gold', 'diamond']) {
      event.texture(ID.mc('quality_food:gui/sprites/quality_icon/' + tier), blank)
    }
  })

  NativeEvents.onEvent(ItemTooltipEvent, event => {
    let stack = event.getItemStack()
    let level = QualityUtils.getQuality(stack).level()
    if (level <= 0) return

    // 已有渔获星级时保留原来的星级行和巨物标记，避免显示两排星星。
    if (Catches['stars(net.minecraft.world.item.ItemStack)'](stack) > 0) return

    let lines = event.getToolTip()
    lines.add(Math.min(1, lines.size()), AnglerJournal.stars(level))
  })
})()
