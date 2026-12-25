(() => {
  if (!Platform.isLoaded('pikafishing')) return

  let hasRod = Platform.isLoaded('handson_fishing')
  let hasGuide = Platform.isLoaded('fieldguide')
  ServerEvents.recipes(event => {
    if (hasGuide) event.remove({ id: 'pikafishing:crafting/fishing_guide' })
    if (!hasRod) return
    event.remove({ id: /^pikafishing:crafting\/.*_fishing_rod$/ })

    // 宝箱和收集奖励里的专用配件可单独放进合成栏，换成现有钓竿能安装的配件。
    let parts = {
      steel_line: 'braided_line',
      polymer_composite_line: 'glow_line',
      detection_reel: 'iron_reel',
      precision_sensor_reel: 'prismarine_reel',
      high_traction_bobber: 'puffer_float',
      micro_pulse_bobber: 'glow_float',
      dzi_bead_bobber: 'glow_float',
      large_hook: 'iron_hook',
      giant_hook: 'iron_hook',
      curvature_attraction_hook: 'gold_hook',
      cod_uncanny_valley_hook: 'iron_hook',
      one_shot_ender_hook: 'gold_hook'
    }
    for (let part of Object.keys(parts)) {
      event.shapeless('handson_fishing:' + parts[part], ['pikafishing:' + part])
        .id('letstogether:fishing/convert/' + part)
    }
  })

  RecipeViewerEvents.removeEntries('item', event => {
    if (hasRod) event.remove('#pikafishing:fishing_rods')
    if (hasGuide) event.remove('pikafishing:fishing_guide')
  })

  if (!hasRod) return
  let VillagerTradesEvent = Java.loadClass('net.neoforged.neoforge.event.village.VillagerTradesEvent')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let RandomSource = Java.loadClass('net.minecraft.util.RandomSource')
  function isRod(stack) {
    let id = String(stack.getId())
    return id.startsWith('pikafishing:') && id.endsWith('_fishing_rod')
  }

  // 仅查看 Pikafishing 自己的交易工厂，保留鱼类收购、货币兑换和其他模组的交易。
  NativeEvents.onEvent(EventPriority.LOWEST, VillagerTradesEvent, event => {
    let random = RandomSource['create(long)'](0)
    for (let offers of event.getTrades().values()) {
      offers.removeIf(listing => {
        if (!String(listing).startsWith('net.bittercat.pikafishing.event.VillagerTradeSetup$')) return false
        let offer = listing.getOffer(null, random)
        return !!offer && (isRod(offer.getBaseCostA()) || isRod(offer.getCostB()) || isRod(offer.getResult()))
      })
    }
  })
})()
