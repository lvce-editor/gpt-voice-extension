import { expect, jest, test } from '@jest/globals'
import type { WorkspaceFileSystemApi } from '../src/parts/WorkspaceFileSystem/WorkspaceFileSystem.ts'
import {
  closeWorkspaceFile,
  openWorkspaceFile,
  readOpenWorkspaceFile,
  setQuickPickValue,
  showFileQuickPick,
  showRecentFoldersQuickPick,
  type WorkspaceMainAreaApi,
  writeOpenWorkspaceFile,
} from '../src/parts/WorkspaceMainArea/WorkspaceMainArea.ts'

const createApi = (
  workspaceUri = 'file:///workspace',
): WorkspaceMainAreaApi => ({
  closeUri: jest.fn(async () => undefined),
  getWorkspaceUri: jest.fn(async () => workspaceUri),
  openUri: jest.fn(async () => undefined),
  readOpenTextDocument: jest.fn(async () => undefined),
  setQuickPickValue: jest.fn(async () => undefined),
  showFileQuickPick: jest.fn(async () => undefined),
  showRecentFoldersQuickPick: jest.fn(async () => undefined),
  writeOpenTextDocument: jest.fn(async () => false),
})

const createFileSystemApi = (): WorkspaceFileSystemApi => ({
  exists: jest.fn(async () => true),
  getWorkspaceUri: jest.fn(async () => 'file:///workspace'),
  readDirWithFileTypes: jest.fn(async () => []),
  readFile: jest.fn(async () => ''),
  writeFile: jest.fn(async () => undefined),
})

test('setQuickPickValue updates the editor quick pick input', async () => {
  const api = createApi()

  await expect(setQuickPickValue('ci.yaml', api)).resolves.toEqual({
    updated: true,
    value: 'ci.yaml',
  })
  expect(api.setQuickPickValue).toHaveBeenCalledWith('ci.yaml')
})

test('showFileQuickPick opens the editor file quick pick', async () => {
  const api = createApi()

  await expect(showFileQuickPick(api)).resolves.toEqual({ shown: true })
  expect(api.showFileQuickPick).toHaveBeenCalledWith()
})

test('showRecentFoldersQuickPick opens the editor recent folders quick pick', async () => {
  const api = createApi()

  await expect(showRecentFoldersQuickPick(api)).resolves.toEqual({
    shown: true,
  })
  expect(api.showRecentFoldersQuickPick).toHaveBeenCalledWith()
})

test('writeOpenWorkspaceFile writes a resolved URI through the editor', async () => {
  const api = createApi()
  jest.mocked(api.writeOpenTextDocument).mockResolvedValue(true)

  await expect(
    writeOpenWorkspaceFile('src/index.ts', 'new content', api),
  ).resolves.toBe(true)
  expect(api.writeOpenTextDocument).toHaveBeenCalledWith(
    'file:///workspace/src/index.ts',
    'new content',
  )
})

test('readOpenWorkspaceFile reads a resolved URI through the editor', async () => {
  const api = createApi()
  jest.mocked(api.readOpenTextDocument).mockResolvedValue('unsaved content')

  await expect(readOpenWorkspaceFile('src/index.ts', api)).resolves.toBe(
    'unsaved content',
  )
  expect(api.readOpenTextDocument).toHaveBeenCalledWith(
    'file:///workspace/src/index.ts',
  )
})

test('readOpenWorkspaceFile normalizes a null RPC result', async () => {
  const api = createApi()
  jest.mocked(api.readOpenTextDocument).mockResolvedValue(null)

  await expect(
    readOpenWorkspaceFile('src/index.ts', api),
  ).resolves.toBeUndefined()
})

test('openWorkspaceFile opens a resolved workspace URI', async () => {
  const api = createApi()
  const fileSystemApi = createFileSystemApi()

  await expect(
    openWorkspaceFile('src/index.ts', { api, fileSystemApi }),
  ).resolves.toEqual({
    opened: true,
    path: 'src/index.ts',
  })
  expect(fileSystemApi.exists).toHaveBeenCalledWith(
    'file:///workspace/src/index.ts',
  )
  expect(api.openUri).toHaveBeenCalledWith('file:///workspace/src/index.ts')
})

test('openWorkspaceFile does not open a missing file', async () => {
  const api = createApi()
  const fileSystemApi = createFileSystemApi()
  jest.mocked(fileSystemApi.exists).mockResolvedValue(false)

  await expect(
    openWorkspaceFile('missing.ts', { api, fileSystemApi }),
  ).rejects.toThrow('Workspace file "missing.ts" was not found.')
  expect(api.openUri).not.toHaveBeenCalled()
})

test('closeWorkspaceFile closes a resolved workspace URI', async () => {
  const api = createApi('github://owner/repo')

  await expect(closeWorkspaceFile('src/index.ts', api)).resolves.toEqual({
    closed: true,
    path: 'src/index.ts',
  })
  expect(api.closeUri).toHaveBeenCalledWith('github://owner/repo/src/index.ts')
})

const openWithApi = (
  uri: string,
  api: Parameters<typeof closeWorkspaceFile>[1],
): ReturnType<typeof openWorkspaceFile> => openWorkspaceFile(uri, { api })

test.each([openWithApi, closeWorkspaceFile])(
  'rejects paths outside the workspace',
  async (operation) => {
    const api = createApi()

    await expect(operation('../outside.ts', api)).rejects.toThrow(
      'Workspace file path cannot leave the opened workspace.',
    )
    expect(api.openUri).not.toHaveBeenCalled()
    expect(api.closeUri).not.toHaveBeenCalled()
  },
)
