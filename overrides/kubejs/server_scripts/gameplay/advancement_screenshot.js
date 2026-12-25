(() => {
  const Earn = Java.loadClass('net.neoforged.neoforge.event.entity.player.AdvancementEvent$AdvancementEarnEvent')
  const KubeJSNet = Java.loadClass('dev.latvian.mods.kubejs.net.KubeJSNet')
  const payload = KubeJSNet.SEND_DATA_FROM_SERVER.id()

  // FancyToasts 在 ToastAddEvent 之前接管弹窗。只通知实际完成可弹窗进度的玩家。
  NativeEvents.onEvent(Earn, event => {
    const display = event.getAdvancement().value().display()
    if (!display.isPresent() || !display.get().shouldShowToast()) return
    const player = event.getEntity()
    if (player.connection && player.connection['hasChannel(net.minecraft.resources.ResourceLocation)'](payload)) {
      player.sendData('letstogether:advancement_screenshot', {})
    }
  })
})()
