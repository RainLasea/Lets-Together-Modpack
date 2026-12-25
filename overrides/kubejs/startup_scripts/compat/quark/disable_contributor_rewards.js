if (Platform.isLoaded('quark')) {
  let NewRegistryEvent = Java.loadClass('net.neoforged.neoforge.registries.NewRegistryEvent')
  NativeEvents.onEvent(NewRegistryEvent, () => {
    let Quark = Java.loadClass('org.violetmoon.quark.base.Quark')
    let ContributorRewardHandler = Java.loadClass('org.violetmoon.quark.base.handler.ContributorRewardHandler')

    Quark.ZETA.loadBus.unsubscribe(ContributorRewardHandler)
    Quark.ZETA.playBus.unsubscribe(ContributorRewardHandler)
  })
}
