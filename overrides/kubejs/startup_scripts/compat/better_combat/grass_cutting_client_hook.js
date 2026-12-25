StartupEvents.postInit(() => {
  if (!Platform.isClientEnvironment() || !Platform.isLoaded('bettercombat')) return

  let CombatEvents = Java.loadClass('net.bettercombat.api.client.BetterCombatClientEvents')
  let AttackHit = Java.loadClass('net.bettercombat.api.client.BetterCombatClientEvents$PlayerAttackHit')
  let KubeJSNet = Java.loadClass('dev.latvian.mods.kubejs.net.KubeJSNet')
  let payload = KubeJSNet.SEND_DATA_FROM_CLIENT.id()

  // ATTACK_HIT 在挥砍结算时触发，空挥也会走这个回调。
  CombatEvents.ATTACK_HIT.register(Java.cast(AttackHit, player => {
    if (!player.connection['hasChannel(net.minecraft.resources.ResourceLocation)'](payload)) return

    let data = NBT.compoundTag()
    data.putInt('combo', player.getComboCount())
    player.sendData('letstogether:better_combat_grass', data)
  }))
})
