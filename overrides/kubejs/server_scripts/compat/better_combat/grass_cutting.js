(() => {
  if (!Platform.isLoaded('bettercombat')) return

  let BetterCombat = Java.loadClass('net.bettercombat.BetterCombatMod')
  let CombatFlags = Java.loadClass('net.bettercombat.api.CombatFlags')
  let AttackHelper = Java.loadClass('net.bettercombat.logic.PlayerAttackHelper')
  let TargetFinder = Java.loadClass('net.bettercombat.client.collision.TargetFinder')
  let WeaponHitBoxes = Java.loadClass('net.bettercombat.client.collision.WeaponHitBoxes')
  let OrientedBoundingBox = Java.loadClass('net.bettercombat.client.collision.OrientedBoundingBox')
  let CollisionHelper = Java.loadClass('net.bettercombat.client.collision.CollisionHelper')
  let ClipContext = Java.loadClass('net.minecraft.world.level.ClipContext')
  let ClipBlock = Java.loadClass('net.minecraft.world.level.ClipContext$Block')
  let ClipFluid = Java.loadClass('net.minecraft.world.level.ClipContext$Fluid')
  let HitType = Java.loadClass('net.minecraft.world.phys.HitResult$Type')
  let Tag = Java.loadClass('net.minecraft.nbt.Tag')
  let NeoForge = Java.loadClass('net.neoforged.neoforge.common.NeoForge')
  let BlockBreak = Java.loadClass('net.neoforged.neoforge.event.level.BlockEvent$BreakEvent')
  let WeakHashMap = Java.loadClass('java.util.WeakHashMap')

  let lastSwingTick = new WeakHashMap()

  NetworkEvents.dataReceived('letstogether:better_combat_grass', event => {
    let player = event.player
    let data = event.data
    if (!data.contains('combo', Tag.TAG_INT)) return
    let combo = data.getInt('combo')
    if (combo < 0 || !player.isAlive() || CombatFlags.isAttackDisabled(player)) return
    if (!player.gameMode.isSurvival() && !player.isCreative()) return

    let tick = player.getServer().getTickCount()
    let config = BetterCombat.config
    let previousTick = lastSwingTick.get(player)
    if (previousTick !== null && tick - previousTick < Math.max(1, config.attack_interval_cap - 1)) return

    let hand = AttackHelper.getCurrentAttack(player, combo)
    if (hand == null) return
    let attack = hand.attack()
    let range = AttackHelper.getRangeForItem(player, hand.itemStack()) * attack.rangeMultiplier()
    if (!Number.isFinite(range) || range <= 0) return
    lastSwingTick.put(player, tick)

    // 使用 Better Combat 的攻击起点、碰撞箱和角度判定。
    let origin = TargetFinder.getInitialTracingPoint(player)
    let angle = Math.max(0, Math.min(360, attack.angle())) / 2
    let aroundPlayer = angle > 90
    let size = WeaponHitBoxes.createHitbox(attack.hitbox(), range, aroundPlayer)
    let hitbox = new OrientedBoundingBox(origin, size, player.getPitch(), player.getYaw())
    if (!aroundPlayer) hitbox = hitbox.offsetAlongAxisZ(size.z / 2)
    hitbox.updateVertex()

    let level = player.serverLevel()
    let radius = range + 0.5
    let min = BlockPos.containing(origin.subtract(radius, radius, radius))
    let max = BlockPos.containing(origin.add(radius, radius, radius))
    let positions = BlockPos.betweenClosed(min, max).iterator()
    let throughWalls = config.allow_attacking_thru_walls
    let drop = !player.isCreative()
    while (positions.hasNext()) {
      let pos = positions.next()
      if (!level.hasChunkAt(pos)) continue
      let state = level.getBlockState(pos)
      let block = state.getBlock()
      if (block !== Blocks.SHORT_GRASS && block !== Blocks.TALL_GRASS) continue

      let bounds = state.getShape(level, pos).bounds().move(pos.getX(), pos.getY(), pos.getZ())
      if (!hitbox.intersects(bounds)) continue
      let nearest = CollisionHelper.distanceVector(origin, bounds)
      let center = bounds.getCenter()
      if (nearest.lengthSqr() > range * range) continue
      if (angle > 0 && CollisionHelper.angleBetween(center.subtract(origin), hitbox.axisZ) > angle &&
          CollisionHelper.angleBetween(nearest, hitbox.axisZ) > angle) continue
      if (!throughWalls &&
          level.clip(new ClipContext(origin, origin.add(nearest), ClipBlock.COLLIDER, ClipFluid.NONE, player)).getType() !== HitType.MISS &&
          level.clip(new ClipContext(origin, center, ClipBlock.COLLIDER, ClipFluid.NONE, player)).getType() !== HitType.MISS) continue

      pos = pos.immutable()
      if (!level.mayInteract(player, pos)) continue
      if (NeoForge.EVENT_BUS.post(new BlockBreak(level, pos, state, player)).isCanceled()) continue
      level.destroyBlock(pos, drop, player)
    }
  })
})()
