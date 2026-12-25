(() => {
  if (!Platform.isLoaded('creaturefeature')) return

  let PotentialSpawns = Java.loadClass('net.neoforged.neoforge.event.level.LevelEvent$PotentialSpawns')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let MobCategory = Java.loadClass('net.minecraft.world.entity.MobCategory')
  let EntitySelector = Java.loadClass('net.minecraft.world.entity.EntitySelector')
  let EntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
  let SpawnerData = Java.loadClass('net.minecraft.world.level.biome.MobSpawnSettings$SpawnerData')
  let Weight = Java.loadClass('net.minecraft.util.random.Weight')
  let WeakHashMap = Java.loadClass('java.util.WeakHashMap')
  let spawnStartSanity = 0.5
  let maxCreatureShare = 0.4
  let eligiblePlayer = EntitySelector.NO_CREATIVE_OR_SPECTATOR.and(EntitySelector.LIVING_ENTITY_STILL_ALIVE)
  let adjustedSpawns = new WeakHashMap()

  function setSpawnWeights(event, entries, originalTotal, targetTotal) {
    if (originalTotal === targetTotal) return

    let originalSum = 0
    let adjustedSum = 0
    for (let entry of entries) {
      originalSum += entry.weight
      let nextSum = Math.round(originalSum * targetTotal / originalTotal)
      let weight = nextSum - adjustedSum
      adjustedSum = nextSum
      if (entry.weight === weight) continue

      let data = entry.data
      event.removeSpawnerData(data)
      if (weight === 0) continue

      // 自然刷怪会再次查询生成池，并用同一个 SpawnerData 对象校验生成位置。
      let variants = adjustedSpawns.get(data)
      if (variants === null) {
        variants = {}
        adjustedSpawns.put(data, variants)
      }
      if (!variants[weight]) variants[weight] = new SpawnerData(data.type, Weight.of(weight), data.minCount, data.maxCount)
      event.addSpawnerData(variants[weight])
    }
  }

  NativeEvents.onEvent(EventPriority.LOWEST, PotentialSpawns, event => {
    if (!MobCategory.MONSTER.equals(event.getMobCategory())) return
    let level = event.getLevel()
    if (!level.isOverworld()) return

    let spawns = event.getSpawnerDataList()
    let creatureSpawns = []
    let vanillaSpawns = []
    let creatureWeight = 0
    let vanillaWeight = 0
    for (let i = 0; i < spawns.size(); i++) {
      let data = spawns.get(i)
      let namespace = String(EntityType.getKey(data.type).getNamespace())
      if (namespace !== 'creaturefeature' && namespace !== 'minecraft') continue

      let weight = data.getWeight().asInt()
      if (namespace === 'creaturefeature') {
        creatureSpawns.push({ data, weight })
        creatureWeight += weight
      } else {
        vanillaSpawns.push({ data, weight })
        vanillaWeight += weight
      }
    }
    if (creatureWeight === 0) return

    let pos = event.getPos()
    let player = level['getNearestPlayer(double,double,double,double,java.util.function.Predicate)'](
      pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5, MobCategory.MONSTER.getDespawnDistance(), eligiblePlayer
    )
    let sanity = player === null ? null : letstogetherSanityHolder.get(player)
    // 模组内部存的是疯狂度，取反后才是玩家看到的理智值。
    let sanityRemaining = sanity === null ? 1 : 1 - sanity.getSanity()
    let progress = Math.max(0, (spawnStartSanity - sanityRemaining) / spawnStartSanity)
    let targetCreatureWeight = Math.round((vanillaWeight || creatureWeight) * progress * maxCreatureShare)

    setSpawnWeights(event, creatureSpawns, creatureWeight, targetCreatureWeight)
    if (vanillaWeight > 0) setSpawnWeights(event, vanillaSpawns, vanillaWeight, vanillaWeight - targetCreatureWeight)
  })
})()
