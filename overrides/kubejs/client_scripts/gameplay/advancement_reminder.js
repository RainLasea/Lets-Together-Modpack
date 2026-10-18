// KubeJS 2101.7.2-build.377. Local notifications use the player's current key mapping.
;(function () {
    var AdvancementsScreen = Java.loadClass('net.minecraft.client.gui.screens.advancements.AdvancementsScreen')
    var BetterScreen = Platform.isLoaded('betteradvancements')
        ? Java.loadClass('betteradvancements.common.gui.BetterAdvancementsScreen') : null
    var firstDelay = 20 * 15
    var interval = 20 * 60 * 30
    var maxNotices = 3
    var ticks = 0
    var nextNotice = firstDelay
    var sent = 0
    var viewed = false

    function reset() {
        ticks = 0
        nextNotice = firstDelay
        sent = 0
        viewed = false
    }

    ClientEvents.loggedIn(reset)
    ClientEvents.loggedOut(reset)
    ClientEvents.tick(function (event) {
        var client = event.client
        if (!event.player || !event.player.isAlive()) return
        var screen = client.screen
        if (screen instanceof AdvancementsScreen || (BetterScreen !== null && screen instanceof BetterScreen)) {
            viewed = true
            nextNotice = ticks + interval
            return
        }
        if (client.isPaused()) return
        ticks++
        // Wait until menus and loading overlays close; never queue a burst of reminders.
        if (screen !== null || client.getOverlay() !== null || sent >= maxNotices || ticks < nextNotice) return
        var mapping = client.options.keyAdvancements
        var title = Text.translate('letstogether.reminder.title')
        var body = mapping.isUnbound()
            ? Text.translate('letstogether.reminder.unbound')
            : Text.translate(viewed || sent > 0 ? 'letstogether.reminder.again' : 'letstogether.reminder.first',
                Text.keybind(mapping.getName()))
        event.player.notify(Notification.ofTitle(title, body))
        sent++
        nextNotice = ticks + interval
    })
})()
