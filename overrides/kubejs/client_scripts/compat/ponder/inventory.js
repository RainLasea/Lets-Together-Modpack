(() => {
  if (!Platform.isLoaded('ponder')) return

  let PonderScreen = Java.loadClass('net.createmod.ponder.foundation.ui.AbstractPonderScreen')
  let InventoryScreen = Java.loadClass('net.minecraft.client.gui.screens.inventory.InventoryScreen')
  let Closing = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Closing')
  let Opening = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Opening')
  let Key = Java.loadClass('net.neoforged.neoforge.client.event.InputEvent$Key')
  let TickPre = Java.loadClass('net.neoforged.neoforge.client.event.ClientTickEvent$Pre')
  let TickPost = Java.loadClass('net.neoforged.neoforge.client.event.ClientTickEvent$Post')
  let menu = null
  let phase = 'idle'

  function reset() {
    menu = null
    phase = 'idle'
  }

  ClientEvents.loggedOut(reset)
  NativeEvents.onEvent(Opening, reset)
  NativeEvents.onEvent(Closing, event => {
    if (event.getScreen() instanceof PonderScreen && Client.player) menu = Client.player.containerMenu
  })

  // 退出思索时 ScreenOpener 可能跳过原容器的 onClose。等切屏完成再检查，
  // 返回上级页面、切换场景或服务端已换菜单时，不能关闭现有界面。
  NativeEvents.onEvent(TickPost, () => {
    if (menu) {
      let previous = menu
      reset()
      let player = Client.player
      if (!player || Client.screen || player.containerMenu !== previous) return
      if (previous !== player.inventoryMenu) player.closeMenu()
      phase = 'waiting'
    }
    if (phase !== 'checking') return
    reset()
    let player = Client.player
    if (!player || Client.screen || Client.getOverlay() || !player.isAlive() || player.isSleeping() ||
        player.isSpectator() || player.containerMenu !== player.inventoryMenu ||
        !Client.gameMode || Client.gameMode.isServerControlledInventory()) return
    Client.setScreen(new InventoryScreen(player))
  })

  // 仅观察回到世界后第一次按下物品栏键。让原版先处理完整的一个客户端刻，
  // 正常打开任何界面都会由 Opening 取消补救，也不会把退出思索的 E 算进去。
  NativeEvents.onEvent(Key, event => {
    if (phase !== 'waiting' || event.getAction() !== 1 || Client.screen || Client.getOverlay()) return
    let key = Client.options.keyInventory
    if (key.matches(event.getKey(), event.getScanCode()) && key.isActiveAndMatches(key.getKey())) phase = 'pressed'
  })
  NativeEvents.onEvent(TickPre, () => {
    if (phase === 'pressed') phase = 'checking'
  })
})()
