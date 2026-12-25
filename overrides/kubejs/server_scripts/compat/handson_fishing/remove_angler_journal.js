(() => {
  if (!Platform.isLoaded('handson_fishing') || !Platform.isLoaded('fieldguide')) return

  let journal = 'handson_fishing:angler_journal'
  ServerEvents.recipes(event => event.remove({ id: journal }))
  RecipeViewerEvents.removeEntries('item', event => event.remove(journal))

  ServerEvents.generateData('after_mods', event => {
    // 保留首次取得鱼竿的进度和教学提示，只取消赠书和旧配方的解锁。
    event.json('handson_fishing:loot_table/gameplay/first_rod', {
      type: 'minecraft:advancement_reward',
      pools: []
    })
    event.json('handson_fishing:advancement/recipes/equipment/angler_journal', {
      'neoforge:conditions': [{ type: 'neoforge:false' }]
    })
  })
})()
