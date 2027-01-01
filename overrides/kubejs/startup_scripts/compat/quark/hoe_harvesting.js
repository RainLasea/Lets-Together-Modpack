(() => {
  if (!Platform.isLoaded('quark')) return
  let RightClickBlock = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$RightClickBlock')
  let Priority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let Result = Java.loadClass('net.minecraft.world.InteractionResult')
  let CropBlock = Java.loadClass('net.minecraft.world.level.block.CropBlock')
  let FarmBlock = Java.loadClass('net.minecraft.world.level.block.FarmBlock')
  let hoes, harvest

  NativeEvents.onEvent(Priority.HIGH, RightClickBlock, event => {
    let player = event.getEntity()
    let stack = event.getItemStack()
    if (stack.isEmpty() || player.isSpectator()) return
    // Quark 在注册期间初始化模块，等实际交互时再取。
    if (!hoes) hoes = Java.loadClass('org.violetmoon.quark.content.tweaks.module.HoeHarvestingModule')
    if (!hoes.isHoe(stack)) return

    let level = event.getLevel()
    let pos = event.getPos()
    let state = level.getBlockState(pos)
    // No Man's Land 会把点中的草向下偏移一格。直接点草下的泥土也要拦截。
    let ground = state.canBeReplaced() ? pos.below() : pos
    let soil = String(level.getBlockState(ground).id)
    if (soil === 'minecraft:dirt' || soil === 'minecraft:grass_block') {
      let cover = level.getBlockState(ground.above())
      if (!cover.isAir() && cover.canBeReplaced()) {
        event.setCancellationResult(Result.PASS)
        event.setCanceled(true)
      }
      return
    }

    // Quark 只在中心有可收获目标时扫描。补上点中幼苗或空耕地的情况。
    if (state.getBlock() instanceof FarmBlock) {
      pos = pos.above()
      state = level.getBlockState(pos)
      if (!state.isAir() && !(state.getBlock() instanceof CropBlock)) return
    } else if (!(state.getBlock() instanceof CropBlock)) return
    if (!harvest) harvest = Java.loadClass('org.violetmoon.quark.content.tweaks.module.SimpleHarvestModule')
    if (!harvest.staticEnabled || harvest.crops.containsKey(state)) return
    let radius = hoes.getRange(stack) - 1
    let harvested = false
    for (let x = -radius; x <= radius; x++) {
      for (let z = -radius; z <= radius; z++) {
        if (!x && !z) continue
        // 复用原模组的权限、掉落和补种流程，不向周围方块递归发送右键。
        if (harvest.tryHarvestOrClickCrop(level, pos.offset(x, 0, z), player, event.getHand(), false)) harvested = true
      }
    }
    if (harvested) {
      event.setCancellationResult(Result.sidedSuccess(level.isClientSide()))
      event.setCanceled(true)
    }
  })
})()
