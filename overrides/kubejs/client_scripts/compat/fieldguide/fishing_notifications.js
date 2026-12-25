(() => {
  if (!Platform.isLoaded('fieldguide')) return
  let pika = Platform.isLoaded('pikafishing')
  let handsOn = Platform.isLoaded('handson_fishing')
  if (!pika && !handsOn) return

  // 两种首次发现消息分别走系统聊天和快捷栏，均由 NeoForge 的 System 事件转发。
  let SystemChat = Java.loadClass('net.neoforged.neoforge.client.event.ClientChatReceivedEvent$System')
  let Translatable = Java.loadClass('net.minecraft.network.chat.contents.TranslatableContents')
  NativeEvents.onEvent(SystemChat, event => {
    let contents = event.getMessage().getContents()
    if (!(contents instanceof Translatable)) return
    let key = String(contents.getKey())
    if ((pika && key === 'tips.pikafishing.guide_unlocked') ||
        (handsOn && key === 'message.handson_fishing.new_kind')) event.setCanceled(true)
  })

  // 保留 Pikafishing 的收集进度奖励，只让 Field Guide 弹出解锁通知。
  if (!pika) return
  let ToastAddEvent = Java.loadClass('net.neoforged.neoforge.client.event.ToastAddEvent')
  let AquaticGuideUnlockToast = Java.loadClass('net.bittercat.pikafishing.client.hud.AquaticGuideUnlockToast')
  NativeEvents.onEvent(ToastAddEvent, event => {
    if (event.getToast() instanceof AquaticGuideUnlockToast) event.setCanceled(true)
  })
})()
