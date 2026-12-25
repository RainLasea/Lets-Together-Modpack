(() => {
  if (!Platform.isLoaded('handson_fishing') || !Platform.isLoaded('fieldguide')) return

  StartupEvents.modifyCreativeTab('pockymods:pocky_mods', event => {
    event.remove('handson_fishing:angler_journal')
  })
})()
