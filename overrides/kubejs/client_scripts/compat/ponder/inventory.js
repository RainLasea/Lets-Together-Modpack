(() => {
  let hasPonder = Platform.isLoaded('ponder')
  let hasGuide = Platform.isLoaded('fieldguide')
  if (!hasPonder && !hasGuide) return

  let PonderScreen = hasPonder && Java.loadClass('net.createmod.ponder.foundation.ui.AbstractPonderScreen')
  let BookScreen = hasGuide && Java.loadClass('com.evandev.fieldguide.client.gui.screens.BookScreen')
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

  function canOpenInventory(player) {
    return player && !Client.getOverlay() && player.isAlive() && !player.isSleeping() &&
      !player.isSpectator() && player.containerMenu === player.inventoryMenu &&
      Client.gameMode && !Client.gameMode.isServerControlledInventory()
  }

  if (hasGuide) {
    let KeyPress = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$KeyPressed$Pre')
    let SearchBox = Java.loadClass('com.evandev.fieldguide.client.gui.widget.FieldGuideSearchBox')
    let TextField = Java.loadClass('com.evandev.fieldguide.client.gui.widget.BookTextFieldWidget')
    let TextArea = Java.loadClass('com.evandev.fieldguide.client.gui.widget.BookTextAreaWidget')

    // 条目页的按钮获得焦点后也会吞掉背包键。只给真正正在输入的控件保留按键。
    NativeEvents.onEvent(KeyPress, event => {
      let screen = event.getScreen()
      if (!(screen instanceof BookScreen) || screen !== Client.screen ||
          !Client.options.keyInventory.matches(event.getKeyCode(), event.getScanCode())) return
      for (let widget of screen.children()) {
        if ((widget instanceof SearchBox || widget instanceof TextField || widget instanceof TextArea) &&
            widget.isFocused()) return
      }
      let player = Client.player
      if (!canOpenInventory(player)) return
      event.setCanceled(true)
      Client.setScreen(new InventoryScreen(player))
    })
  }

  ClientEvents.loggedOut(reset)
  NativeEvents.onEvent(Opening, reset)
  NativeEvents.onEvent(Closing, event => {
    let screen = event.getScreen()
    if (Client.player && ((hasPonder && screen instanceof PonderScreen) ||
        (hasGuide && screen instanceof BookScreen))) menu = Client.player.containerMenu
  })

  // 退出思索或图鉴时可能跳过原容器的 onClose。等切屏完成再检查，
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
    if (Client.screen || !canOpenInventory(player)) return
    Client.setScreen(new InventoryScreen(player))
  })

  // 仅观察回到世界后第一次按下物品栏键。让原版先处理完整的一个客户端刻，
  // 正常打开任何界面都会由 Opening 取消补救，也不会把退出界面的 E 算进去。
  NativeEvents.onEvent(Key, event => {
    if (phase !== 'waiting' || event.getAction() !== 1 || Client.screen || Client.getOverlay()) return
    let key = Client.options.keyInventory
    if (key.matches(event.getKey(), event.getScanCode()) && key.isActiveAndMatches(key.getKey())) phase = 'pressed'
  })
  NativeEvents.onEvent(TickPre, () => {
    if (phase === 'pressed') phase = 'checking'
  })
})()
