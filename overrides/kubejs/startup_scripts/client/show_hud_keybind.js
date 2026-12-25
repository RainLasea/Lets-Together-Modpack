if (Platform.isClientEnvironment()) {
  KeyBindEvents.registry(event => {
    event.register('letstogether.show_hud', 'KEY_TAB')
      .category('key.categories.gameplay')
      .inGame()
  })
}
