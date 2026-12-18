import type { Test } from '@lvce-editor/test-with-playwright'

// DIAGNOSTIC (temporary): does Workspace.setUri by itself stall (nosidebar)?
export const name = 'gpt-voice-diag-setUri-nosidebar-1'

export const test: Test = async ({ Command, FileSystem, Workspace }) => {
  const tmpDir = await FileSystem.getTmpDir()
  const currentUri = `${tmpDir}/current-workspace`
  const targetUri = `${tmpDir}/about-view`
  await FileSystem.mkdir(currentUri)
  await FileSystem.mkdir(targetUri)
  await Workspace.setUri(currentUri)

   
  let stallTimer: ReturnType<typeof setTimeout> | undefined
  const stalled = new Promise<never>((_resolve, reject) => {
    // eslint-disable-next-line e2e/no-timeouts
    stallTimer = setTimeout(() => reject(new Error('Diagnostic: Workspace.setUri stalled (nosidebar) for 20000ms')), 20_000)
  })
  try {
    await Promise.race([Workspace.setUri(targetUri), stalled])
  } finally {
    clearTimeout(stallTimer)
  }
  const actualUri = await Command.execute('Workspace.getUri')
  if (actualUri !== targetUri) {
    throw new Error(`Expected workspace ${targetUri}, received ${String(actualUri)}`)
  }
}
