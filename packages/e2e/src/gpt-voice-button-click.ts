import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'gpt-voice-button-click'

export const test: Test = async ({ Command, expect, Locator, SideBar }) => {
  await Command.executeExtensionCommand('GptVoice.setIsTest')
  await SideBar.open('gpt-voice.views.default')
  const button = Locator('.GptVoiceButton')
  await expect(button).toBeVisible()
  await Command.executeExtensionCommand('GptVoice.handleClickStart')

  // assert
  const listeningBubble = Locator('.GptVoiceBubble.listening')
  await expect(listeningBubble).toBeVisible()
}
