(() => {
  let TutorialSteps = Java.loadClass('net.minecraft.client.tutorial.TutorialSteps')

  ClientEvents.loggedIn(event => {
    let client = event.client
    client.options.hideBundleTutorial = true
    client.getTutorial().setStep(TutorialSteps.NONE)
  })
})()
