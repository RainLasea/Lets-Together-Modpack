// 死亡点在走近两格后清除。参考 BizCub 的 Death Locator 2.3（MIT）。
// https://modrinth.com/datapack/death-locator-bar
(() => {
  if (!Platform.isLoaded('vanillabackport')) return

  let JavaUUID = Java.loadClass('java.util.UUID')
  let ResourceKey = Java.loadClass('net.minecraft.resources.ResourceKey')
  let Optional = Java.loadClass('java.util.Optional')
  let Integer = Java.loadClass('java.lang.Integer')
  let Tag = Java.loadClass('net.minecraft.nbt.Tag')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let WaypointIcon = Java.loadClass('com.blackgear.vanillabackport.common.api.modules.waypoints.Waypoint$Icon')
  let WaypointStyles = Java.loadClass('com.blackgear.vanillabackport.common.api.modules.waypoints.WaypointStyleAssets')
  let WaypointPacket = Java.loadClass('com.blackgear.vanillabackport.core.network.ClientboundTrackedWaypointPacket')
  let PayloadDistributor = Java.loadClass('com.blackgear.platform.core.networking.PayloadDistributor')
  let GameRules = Java.loadClass('com.blackgear.vanillabackport.common.registries.ModGameRules')
  let Attributes = Java.loadClass('com.blackgear.vanillabackport.common.registries.entities.ModAttributes')
  let style = ResourceKey.create(WaypointStyles.ROOT_ID, ID.mc('letstogether:death_locator/skull'))
  let icon = new WaypointIcon(style, Optional.of(Integer.valueOf(-1)))
  let sent = new Map()
  let triggers = [
    'bizcub.use_recovery_compass',
    'bizcub.dont_use_recovery_compass',
    'bizcub.clear_all_points'
  ]

  function dataFor(player) {
    // 存在世界的 KubeJS 持久数据中，以玩家 UUID 区分；死亡重生和重进存档不会丢失。
    let root = player.getServer().persistentData
    if (!root.contains('letstogether_death_locator')) {
      root.put('letstogether_death_locator', NBT.compoundTag())
    }
    let players = root.getCompound('letstogether_death_locator')
    let id = player.uuid.toString()
    if (!players.contains(id)) {
      let data = NBT.compoundTag()
      data.put('points', NBT.listTag())
      players.put(id, data)
    }
    return players.getCompound(id)
  }

  function removePoint(player, id) {
    PayloadDistributor.sendToPlayer(player, WaypointPacket.removeWaypoint(UUID.fromString(id)))
  }

  NativeEvents.onEvent(EventPriority.LOWEST,
    'net.neoforged.neoforge.event.entity.living.LivingDeathEvent', event => {
      let player = event.entity
      if (!player.isServerPlayer()) return

      let position = player.blockPosition()
      let point = NBT.compoundTag()
      point.putString('id', JavaUUID.randomUUID().toString())
      point.putString('dimension', String(player.level.dimension))
      point.putInt('x', position.getX())
      point.putInt('y', position.getY())
      point.putInt('z', position.getZ())
      dataFor(player).getList('points', Tag.TAG_COMPOUND).add(point)
    })

  PlayerEvents.loggedIn(event => sent.delete(event.player.uuid.toString()))
  PlayerEvents.loggedOut(event => sent.delete(event.player.uuid.toString()))
  PlayerEvents.respawned(event => sent.delete(event.player.uuid.toString()))

  PlayerEvents.tick(event => {
    let player = event.player

    let id = player.uuid.toString()
    let data = dataFor(player)
    let points = data.getList('points', Tag.TAG_COMPOUND)
    let visible = sent.get(id)
    if (visible === undefined) {
      // /reload 后先移除已有定位包，再按当前维度、指南针设置重新发送。
      for (let i = 0; i < points.size(); i++) removePoint(player, points.getCompound(i).getString('id'))
      visible = new Set()
      sent.set(id, visible)
    }

    // 保留原数据包的 /trigger 命令，设置和清理只作用于执行者自己的死亡点。
    let scoreboard = player.getServer().getScoreboard()
    for (let i = 0; i < triggers.length; i++) {
      let objective = scoreboard.getObjective(triggers[i])
      if (objective === null) continue
      let score = scoreboard.getOrCreatePlayerScore(player, objective)
      if (score.get() > 0) {
        if (i === 2) points.clear()
        else data.putBoolean('require_compass', i === 0)
        score.set(0)
      }
      score.unlock()
    }

    let dimension = String(player.level.dimension)
    let alive = player.isAlive() && !player.isSpectator()
    let enabled = alive && player.getServer().getGameRules().getBoolean(GameRules.RULE_LOCATOR_BAR) &&
      player.getAttributeValue(Attributes.WAYPOINT_RECEIVE_RANGE) > 0
    if (enabled && data.getBoolean('require_compass')) {
      enabled = player.offHandItem.id === 'minecraft:recovery_compass' ||
        player.inventory.find('minecraft:recovery_compass') >= 0
    }

    let current = new Set()
    for (let i = points.size() - 1; i >= 0; i--) {
      let point = points.getCompound(i)
      if (point.getString('dimension') !== dimension) continue
      let x = point.getInt('x')
      let y = point.getInt('y')
      let z = point.getInt('z')
      if (alive && player.distanceToSqr(x + 0.5, y, z + 0.5) <= 4) {
        points.remove(i)
        continue
      }
      if (!enabled) continue

      let pointId = point.getString('id')
      current.add(pointId)
      if (!visible.has(pointId)) {
        PayloadDistributor.sendToPlayer(player,
          WaypointPacket.addWaypointPosition(UUID.fromString(pointId), icon, new BlockPos(x, y, z)))
      }
    }
    visible.forEach(pointId => {
      if (!current.has(pointId)) removePoint(player, pointId)
    })
    sent.set(id, current)
  })
})()
