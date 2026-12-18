import type { Test } from '@lvce-editor/test-with-playwright'

const createFixture = (aboutViewUri: string) =>
  ({
    expect: {
      assistantText: 'The about-view workspace is open.',
      toolCalls: [
        {
          arguments: {},
          name: 'get_recently_opened_folders',
          output: {
            folders: [{ name: 'about-view', uri: aboutViewUri }],
          },
        },
        {
          arguments: { uri: aboutViewUri },
          name: 'open_workspace_folder',
          output: { opened: true, uri: aboutViewUri },
        },
      ],
      userText: 'Open about-view.',
    },
    name: 'open-recent-workspace',
    schemaVersion: 1,
    source: {
      realtimeModel: 'gpt-realtime-2.1-mini',
      text: 'Open about-view.',
    },
    trace: [
      {
        atMs: 0,
        direction: 'server',
        event: {
          delta: 'Open about-view.',
          item_id: 'user_item_1',
          type: 'conversation.item.input_audio_transcription.delta',
        },
      },
      {
        atMs: 350,
        direction: 'server',
        event: {
          arguments: '{}',
          call_id: 'call_1',
          name: 'get_recently_opened_folders',
          type: 'response.function_call_arguments.done',
        },
      },
      {
        atMs: 351,
        direction: 'client',
        event: {
          item: {
            call_id: 'call_1',
            output: JSON.stringify({
              folders: [{ name: 'about-view', uri: aboutViewUri }],
            }),
            type: 'function_call_output',
          },
          type: 'conversation.item.create',
        },
      },
      {
        atMs: 352,
        direction: 'client',
        event: { type: 'response.create' },
      },
      {
        atMs: 650,
        direction: 'server',
        event: {
          arguments: JSON.stringify({ uri: aboutViewUri }),
          call_id: 'call_2',
          name: 'open_workspace_folder',
          type: 'response.function_call_arguments.done',
        },
      },
      {
        atMs: 651,
        direction: 'client',
        event: {
          item: {
            call_id: 'call_2',
            output: JSON.stringify({ opened: true, uri: aboutViewUri }),
            type: 'function_call_output',
          },
          type: 'conversation.item.create',
        },
      },
      {
        atMs: 652,
        direction: 'client',
        event: { type: 'response.create' },
      },
      {
        atMs: 900,
        direction: 'server',
        event: {
          delta: 'The about-view workspace is open.',
          item_id: 'assistant_item_1',
          type: 'response.output_audio_transcript.delta',
        },
      },
    ],
  }) as const

const waitForWorkspaceUri = async (getWorkspaceUri: () => Promise<unknown>, expectedUri: string): Promise<void> => {
  let actualUri: unknown
  for (let attempt = 0; attempt < 10_000; attempt++) {
    actualUri = await getWorkspaceUri()
    if (actualUri === expectedUri) {
      return
    }
  }
  throw new Error(`Expected workspace ${expectedUri}, received ${String(actualUri)}`)
}

export const name = 'gpt-voice-fixture-open-recent-workspace-repeat-3'

export const test: Test = async ({ Command, expect, FileSystem, Locator, SideBar, Workspace }) => {
  // DIAGNOSTIC (temporary): records the current stage so a stall is reported by name before the harness timeout.
  let stage = 'start'
  let expectedProbeUri = ''
  let stallTimer: ReturnType<typeof setTimeout> | undefined
  const stalled = new Promise<never>((_resolve, reject) => {
    // eslint-disable-next-line e2e/no-timeouts
    stallTimer = setTimeout(() => {
      // DIAGNOSTIC: probe whether Workspace.setUri already updated the renderer URI at the moment of the stall.
      void Command.execute('Workspace.getUri')
        .then((probedUri) =>
          reject(
            new Error(
              `Diagnostic: test stalled at stage "${stage}" for 20000ms; expected=${expectedProbeUri} workspaceUriAtStall=${String(probedUri)}`,
            ),
          ),
        )
        .catch((error) => reject(new Error(`Diagnostic: test stalled at stage "${stage}" for 20000ms; getUri probe failed: ${String(error)}`)))
    }, 20_000)
  })
  const body = async (): Promise<void> => {
    stage = 'mkdir-and-set-workspace'
    const tmpDir = await FileSystem.getTmpDir()
    const currentWorkspaceUri = `${tmpDir}/current-workspace`
    const aboutViewUri = `${tmpDir}/about-view`
    expectedProbeUri = aboutViewUri
    await FileSystem.mkdir(currentWorkspaceUri)
    await FileSystem.mkdir(aboutViewUri)
    await Workspace.setUri(currentWorkspaceUri)
    stage = 'recently-opened-setup'
    // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
    await Command.execute('RecentlyOpened.clearRecentlyOpened')
    // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
    await Command.execute('RecentlyOpened.addToRecentlyOpened', aboutViewUri)

    const fixture = createFixture(aboutViewUri)
    stage = 'set-is-test-and-open-sidebar'
    await Command.executeExtensionCommand('GptVoice.setIsTest')
    await SideBar.open('gpt-voice.views.default')
    stage = 'replay-fixture'
    await Command.executeExtensionCommand('GptVoice.replayFixture', fixture)

    const voice = Locator('.GptVoice')
    const userTranscript = Locator('.GptVoiceTranscriptItemUser')
    const assistantTranscript = Locator('.GptVoiceTranscriptItemAi')
    stage = 'expect-get-recently-opened-ran'
    await expect(voice).toContainText('Ran get_recently_opened_folders')
    stage = 'expect-open-workspace-ran'
    await expect(voice).toContainText('Ran open_workspace_folder')
    stage = 'wait-for-workspace-uri'
    await waitForWorkspaceUri(() => Command.execute('Workspace.getUri'), aboutViewUri)
    stage = 'expect-user-transcript'
    await expect(userTranscript).toHaveText(fixture.expect.userText)
    stage = 'expect-assistant-transcript'
    await expect(assistantTranscript).toHaveText(fixture.expect.assistantText)
    stage = 'done'
  }
  try {
    await Promise.race([body(), stalled])
  } finally {
    clearTimeout(stallTimer)
  }
}
