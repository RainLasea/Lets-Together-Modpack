(() => {
  let Cat = Java.loadClass('net.minecraft.world.entity.animal.Cat')
  let GoalFlag = Java.loadClass('net.minecraft.world.entity.ai.goal.Goal$Flag')
  let CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
  let EntityInteract = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteract')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let KubeJSNet = Java.loadClass('dev.latvian.mods.kubejs.net.KubeJSNet')
  let payload = KubeJSNet.SEND_DATA_FROM_SERVER.id()
  let maxGap = 40
  let songTicks = 1205 // spin.ogg 全长 60.245 秒。
  let pending = new Map()
  let streaks = new Map()
  let playing = new Map()

  // 原版每 5 tick 会重设行为开关。只在播放时暂停走动和张望，不写入 NoAI 或坐下指令。
  function holdStill(state, id, now) {
    let cat = state.cat
    if (!cat.isAlive() || now >= state.end || cat.isPassenger()) {
      cat.goalSelector.enableControlFlag(GoalFlag.MOVE)
      cat.goalSelector.enableControlFlag(GoalFlag.LOOK)
      playing.delete(id)
      return
    }
    cat.goalSelector.disableControlFlag(GoalFlag.MOVE)
    cat.goalSelector.disableControlFlag(GoalFlag.LOOK)
    cat.getNavigation().stop()
    cat.setPitch(0)
    cat.setMotion(0, cat.getMotionY(), 0)
    if (cat.getX() !== state.x || cat.getZ() !== state.z) {
      cat.setPos(state.x, cat.getY(), state.z)
    }
  }

  function start(cat) {
    let data = new CompoundTag()
    data.putInt('id', cat.getId())
    data.putString('uuid', String(cat.uuid))
    let players = cat.level.players
    for (let i = 0; i < players.size(); i++) {
      let viewer = players.get(i)
      if (viewer.distanceToSqr(cat.getX(), cat.getY(), cat.getZ()) > 24 * 24) continue
      if (viewer.connection['hasChannel(net.minecraft.resources.ResourceLocation)'](payload)) {
        viewer.sendData('letstogether:oiiai_cat', data)
      }
    }
  }

  // 交互事件早于原版的坐下指令。确认指令确实变了，避免喂鱼、染项圈或取消交互误计数。
  function confirm(attempt, owner) {
    let cat = attempt.cat
    if (!cat.isAlive() || cat.isOrderedToSit() === attempt.before) return
    let id = String(cat.uuid)
    let tick = attempt.tick
    let last = streaks.get(owner)
    let count = last && last.id === id && tick - last.tick <= maxGap ? last.count + 1 : 1
    if (count < 20) {
      streaks.set(owner, { id, tick, count })
      return
    }
    streaks.delete(owner)
    playing.set(id, { cat, x: cat.getX(), z: cat.getZ(), end: tick + songTicks })
    start(cat)
  }

  NativeEvents.onEvent(EventPriority.LOWEST, EntityInteract, event => {
    let player = event.getEntity()
    if (!player.isServerPlayer() || player.isSpectator() || event.isCanceled()) return
    let cat = event.getTarget()
    if (!(cat instanceof Cat) || !cat.isOwnedBy(player)) return

    let owner = String(player.uuid)
    // 同一 tick 收到多次右键时，在下一次交互前结算上一次。
    let previous = pending.get(owner)
    if (previous) {
      pending.delete(owner)
      confirm(previous, owner)
    }
    let tick = player.getServer().getTickCount()
    if (playing.has(String(cat.uuid))) {
      streaks.delete(owner)
      return
    }
    pending.set(owner, { cat, tick, before: cat.isOrderedToSit() })
  })

  ServerEvents.tick(event => {
    if (pending.size) {
      pending.forEach(confirm)
      pending.clear()
    }
    if (!streaks.size && !playing.size) return
    let now = event.getServer().getTickCount()
    playing.forEach((state, id) => holdStill(state, id, now))
    if (now % 20 !== 0) return
    streaks.forEach((last, owner) => {
      if (now - last.tick > maxGap) streaks.delete(owner)
    })
  })

  PlayerEvents.loggedOut(event => {
    let owner = String(event.player.uuid)
    pending.delete(owner)
    streaks.delete(owner)
  })
})()
