(() => {
  if (!Platform.isLoaded('quark') || !Platform.isLoaded('entity_player_compat') ||
      !Platform.isLoaded('entity_model_features')) return

  let RenderPlayerPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderPlayerEvent$Pre')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let Pose = Java.loadClass('net.minecraft.world.entity.Pose')
  let EmoteHandler = Java.loadClass('org.violetmoon.quark.content.tweaks.client.emote.EmoteHandler')
  let ModelAccessor = Java.loadClass('org.violetmoon.quark.content.tweaks.client.emote.ModelAccessor')
  let EntityPlayerCompatApi = Java.loadClass('com.entityplayercompat.api.EntityPlayerCompatApi')
  let DrivenPart = Java.loadClass('com.entityplayercompat.api.EntityPlayerCompatApi$DrivenPart')

  // EPC 在 LivingEntityRenderer 开始渲染时读取部位，渲染结束后自动清除。
  NativeEvents.onEvent(EventPriority.LOWEST, RenderPlayerPre, event => {
    let player = event.getEntity()
    let emote = EmoteHandler.getPlayerEmote(player)
    // 与 Quark 的 updateEmotes 保持一致，避免潜行或动作被打断时暂停 FA。
    if (!emote || emote.isDone() || !Pose.STANDING.equals(player.getPose())) return

    let parts = []
    if (emote.usesBodyPart(ModelAccessor.HEAD)) parts.push(DrivenPart.HEAD)
    if (emote.usesBodyPart(ModelAccessor.BODY)) parts.push(DrivenPart.TORSO)
    if (emote.usesBodyPart(ModelAccessor.RIGHT_ARM)) parts.push(DrivenPart.RIGHT_ARM)
    if (emote.usesBodyPart(ModelAccessor.LEFT_ARM)) parts.push(DrivenPart.LEFT_ARM)
    if (emote.usesBodyPart(ModelAccessor.RIGHT_LEG)) parts.push(DrivenPart.RIGHT_LEG)
    if (emote.usesBodyPart(ModelAccessor.LEFT_LEG)) parts.push(DrivenPart.LEFT_LEG)
    if (parts.length) EntityPlayerCompatApi.reportDrivenParts(player, parts)
  })
})()
