(() => {
  let RenderGuiLayerPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiLayerEvent$Pre')
  let manaLayer = ID.mc('irons_spellbooks:mana_overlay')
  let manaUnlocked = false

  NetworkEvents.dataReceived('letstogether:mana_hud', event => {
    manaUnlocked = event.data.getBoolean('unlocked')
  })

  ClientEvents.loggedOut(() => {
    manaUnlocked = false
  })

  NativeEvents.onEvent(RenderGuiLayerPre, event => {
    if (!manaUnlocked && manaLayer.equals(event.getName())) event.setCanceled(true)
  })
})()
